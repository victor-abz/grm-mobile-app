import { synchronize } from '@nozbe/watermelondb/sync';
import WatermelonSyncManager, { SYNC_PHASE_UPDATE_REQUIRED } from '../WatermelonSyncManager';
import { AppUpdateRequiredError } from '../../utils/syncErrors';

jest.mock('@nozbe/watermelondb/sync', () => ({ synchronize: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
jest.mock('../../utils/logger', () => {
  const noop = () => {};
  const logger = new Proxy({}, { get: () => noop });
  return { logger };
});

const emptyPull = { message: { changes: {}, timestamp: 2000, hasMore: false } };

const makeManager = () => {
  jest.spyOn(WatermelonSyncManager.prototype, 'refreshPendingChanges').mockResolvedValue();
  const frappeCall = { get: jest.fn().mockResolvedValue(emptyPull), post: jest.fn() };
  const manager = new WatermelonSyncManager({ schema: { version: 3 } }, frappeCall);
  manager.isLocalDatabaseEmpty = jest.fn().mockResolvedValue(false);
  manager.getReconciliationCounts = jest.fn().mockResolvedValue({ grm_projects: 2 });
  manager.processNewAttachmentsForDownload = jest.fn().mockResolvedValue();
  return { manager, frappeCall };
};

const pullParams = (frappeCall) => {
  expect(frappeCall.get).toHaveBeenCalledWith('egrm.api.sync.pull_changes', expect.any(Object));
  return frappeCall.get.mock.calls[0][1];
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('pullChanges after a local schema migration', () => {
  const migration = {
    from: 1,
    tables: [],
    columns: [{ table: 'grm_issue_categories', columns: ['handler_role'] }],
  };

  it('requests a full sync instead of an incremental pull', async () => {
    const { manager, frappeCall } = makeManager();

    await manager.pullChanges({ lastPulledAt: 1000, schemaVersion: 3, migration });

    const params = pullParams(frappeCall);
    expect(params.fullSync).toBe(1);
    expect(params).not.toHaveProperty('lastPulledAt');
    expect(params).not.toHaveProperty('counts');
    expect(params).not.toHaveProperty('paging');
  });

  it('starts over even when a replay was in flight', async () => {
    const { manager, frappeCall } = makeManager();
    manager.replayInProgress = true;

    await manager.pullChanges({ lastPulledAt: 1000, schemaVersion: 3, migration });

    const params = pullParams(frappeCall);
    expect(params.fullSync).toBe(1);
    expect(params).not.toHaveProperty('paging');
  });

  it('pulls incrementally when there is no migration', async () => {
    const { manager, frappeCall } = makeManager();

    await manager.pullChanges({ lastPulledAt: 1000, schemaVersion: 3, migration: null });

    const params = pullParams(frappeCall);
    expect(params).not.toHaveProperty('fullSync');
    expect(params.lastPulledAt).toBe(1000);
    expect(JSON.parse(params.counts)).toEqual({ grm_projects: 2 });
  });
});

describe('sync() when the server requires a newer app', () => {
  it('announces update_required to global listeners, then rethrows', async () => {
    const { manager } = makeManager();
    synchronize.mockRejectedValueOnce(new AppUpdateRequiredError('Minimum version is 2.0'));
    const seen = [];
    const unsubscribe = WatermelonSyncManager.addGlobalSyncListener((status) =>
      seen.push(status.phase)
    );

    try {
      await expect(manager.sync()).rejects.toBeInstanceOf(AppUpdateRequiredError);
    } finally {
      unsubscribe();
    }

    expect(seen).toContain('error');
    expect(seen).toContain(SYNC_PHASE_UPDATE_REQUIRED);
  });

  it('does not announce update_required for other failures', async () => {
    const { manager } = makeManager();
    synchronize.mockRejectedValueOnce(new Error('Network request failed'));
    const listener = jest.fn();
    const unsubscribe = WatermelonSyncManager.addGlobalSyncListener(listener);

    try {
      await expect(manager.sync()).rejects.toThrow('Network request failed');
    } finally {
      unsubscribe();
    }

    const phases = listener.mock.calls.map(([status]) => status.phase);
    expect(phases).not.toContain(SYNC_PHASE_UPDATE_REQUIRED);
  });

  it('stops notifying a global listener once it is removed', async () => {
    const { manager } = makeManager();
    const listener = jest.fn();
    WatermelonSyncManager.addGlobalSyncListener(listener)();

    manager.notifyListeners({ phase: SYNC_PHASE_UPDATE_REQUIRED });

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('push outcome report', () => {
  it('counts rejected, discarded and reverted records and keeps their codes', async () => {
    const { manager } = makeManager();
    manager.destroyDiscardedRecords = jest.fn().mockResolvedValue({ grm_issues: ['d1'] });

    const result = await manager.applyPushOutcome({
      rejected: { grm_issues: ['r1'] },
      discarded: { grm_issues: ['d1'] },
      reverted: { grm_issues: ['v1', 'v2'] },
      messages: {
        r1: 'Pas autorisé.',
        d1: 'This record no longer exists on the server.',
        v1: 'Uruhare rukenewe.',
        v2: 'Uruhare rukenewe.',
      },
      codes: { r1: 'permission_denied', v1: 'handler_role_required', v2: 'handler_role_required' },
    });

    const report = manager.getPushReport();
    expect(report.rejectedCount).toBe(1);
    expect(report.discardedCount).toBe(1);
    expect(report.revertedCount).toBe(2);
    expect(report.reasons).toEqual([
      { message: 'Pas autorisé.', code: 'permission_denied' },
      { message: 'This record no longer exists on the server.', code: null },
      { message: 'Uruhare rukenewe.', code: 'handler_role_required' },
    ]);
    // Reverted edits are marked synced: only rejected and discarded stay dirty.
    expect(result).toEqual({ experimentalRejectedIds: { grm_issues: ['r1', 'd1'] } });
  });

  it('never reports a reason with zero counts when only edits were reverted', async () => {
    const { manager } = makeManager();

    const result = await manager.applyPushOutcome({
      rejected: {},
      discarded: {},
      reverted: { grm_issues: ['v1'] },
      messages: { v1: 'Only holders of the role may handle issues in this category.' },
      codes: { v1: 'handler_role_required' },
    });

    const report = manager.getPushReport();
    expect(report.reasons).toHaveLength(1);
    expect(report.rejectedCount + report.discardedCount + report.revertedCount).toBe(1);
    expect(result).toBeUndefined();
  });

  it('leaves codes undefined for a server that sends none', async () => {
    const { manager } = makeManager();

    await manager.applyPushOutcome({
      rejected: { grm_issues: ['r1'] },
      messages: { r1: 'You do not have permission to update this issue.' },
    });

    const report = manager.getPushReport();
    expect(report.revertedCount).toBe(0);
    expect(report.reasons).toEqual([
      { message: 'You do not have permission to update this issue.', code: undefined },
    ]);
  });
});

describe('attachment files pulled before their rows exist', () => {
  // A tiny in-memory stand-in for the grm_issue_attachments collection: rows
  // only exist once the "pull" has been applied, as in WatermelonDB.
  const makeDb = () => {
    const rows = new Map();
    const makeRow = (id) => {
      const row = { id, localUrl: null };
      row.update = jest.fn(async (fn) => fn(row));
      row.prepareUpdate = jest.fn((fn) => {
        fn(row);
        return row;
      });
      return row;
    };
    const ids = (clauses) => {
      const where = clauses.find((c) => c.type === 'where');
      const { comparison } = where;
      return comparison.operator === 'oneOf' ? comparison.right.values : [comparison.right.value];
    };
    const db = {
      schema: { version: 3 },
      rows,
      applyPull: (...newIds) => newIds.forEach((id) => rows.set(id, makeRow(id))),
      get: () => ({
        query: (...clauses) => ({
          fetch: async () =>
            ids(clauses)
              .map((id) => rows.get(id))
              .filter(Boolean),
        }),
      }),
      write: jest.fn(async (fn) => fn()),
      batch: jest.fn(async () => {}),
    };
    return db;
  };

  it('queues the path, then applies it once the pull is committed', async () => {
    const db = makeDb();
    const manager = new WatermelonSyncManager(db, {});

    await manager.updateAttachmentLocalPath('att-new', 'file:///docs/att-new_photo.jpg');
    expect(manager.pendingAttachmentPaths.get('att-new')).toBe('file:///docs/att-new_photo.jpg');

    db.applyPull('att-new');
    await manager.applyPendingAttachmentPaths();

    expect(db.rows.get('att-new').localUrl).toBe('file:///docs/att-new_photo.jpg');
    expect(manager.pendingAttachmentPaths.size).toBe(0);
  });

  it('updates an existing row straight away', async () => {
    const db = makeDb();
    db.applyPull('att-old');
    const manager = new WatermelonSyncManager(db, {});

    await manager.updateAttachmentLocalPath('att-old', 'file:///docs/att-old_a.pdf');

    expect(db.rows.get('att-old').localUrl).toBe('file:///docs/att-old_a.pdf');
    expect(manager.pendingAttachmentPaths.size).toBe(0);
  });

  it('drops a queued path whose row never arrived', async () => {
    const db = makeDb();
    const manager = new WatermelonSyncManager(db, {});

    await manager.updateAttachmentLocalPath('att-gone', 'file:///docs/att-gone_x.jpg');
    await manager.applyPendingAttachmentPaths();

    expect(db.batch).not.toHaveBeenCalled();
    expect(manager.pendingAttachmentPaths.size).toBe(0);
  });

  // Drive sync() with a synchronize() stand-in that, like WatermelonDB, runs
  // the pull (the file lands before its row), saves the rows, then pushes.
  const syncWith = (db, { pushFails = false } = {}) => {
    jest.spyOn(WatermelonSyncManager.prototype, 'refreshPendingChanges').mockResolvedValue();
    const manager = new WatermelonSyncManager(db, { get: jest.fn(), post: jest.fn() });
    manager.isLocalDatabaseEmpty = jest.fn().mockResolvedValue(false);
    manager.getReconciliationCounts = jest.fn().mockResolvedValue({});
    manager.processNewAttachmentsForDownload = jest.fn().mockResolvedValue();
    synchronize.mockImplementationOnce(async () => {
      await manager.updateAttachmentLocalPath('att-1', 'file:///docs/att-1_photo.jpg');
      expect(db.rows.has('att-1')).toBe(false);
      db.applyPull('att-1');
      if (pushFails) {
        throw new Error('push failed');
      }
      return {};
    });
    return manager;
  };

  it('sync() applies the queued path only after the page is saved', async () => {
    const db = makeDb();
    const manager = syncWith(db);

    await manager.sync();

    const row = db.rows.get('att-1');
    expect(row.localUrl).toBe('file:///docs/att-1_photo.jpg');
    expect(db.batch).toHaveBeenCalledWith(row);
    expect(manager.pendingAttachmentPaths.size).toBe(0);
  });

  it('sync() still applies the queued path when the push fails', async () => {
    const db = makeDb();
    const manager = syncWith(db, { pushFails: true });

    await expect(manager.sync()).rejects.toThrow('push failed');

    expect(db.rows.get('att-1').localUrl).toBe('file:///docs/att-1_photo.jpg');
    expect(manager.pendingAttachmentPaths.size).toBe(0);
  });
});
