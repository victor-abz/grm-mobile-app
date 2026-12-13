import React from 'react';
import { ActivityIndicator, SafeAreaView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { withObservables } from '@nozbe/watermelondb/react';
import { Q } from '@nozbe/watermelondb';
import watermelonManager from '../../../database/watermelonManager';
import Content from './containers/Content';
import useUserContext from '../../../hooks/useUserContext';
import { canAccessIssue } from '../../../utils/categoryRules';
import { styles } from './IssueDetail.styles';

const IssueDetail = ({
  route,
  issue,
  categories = [],
  types = [],
  statuses = [],
  ageGroups = [],
  citizenGroups = [],
  regions = [],
  projects = [],
  users = [],
}) => {
  const { params } = route;
  const customStyles = styles();

  // Get the issue from route params or from the observable
  // Handle both array from observable and single issue object
  const issueData = Array.isArray(issue) && issue.length > 0 ? issue[0] : issue || params.item;
  const { t } = useTranslation();
  const { userContext, loading: userContextLoading } = useUserContext();

  // Wait for the user's roles before deciding: checking against a context that
  // has not loaded yet would let anyone open a restricted issue.
  if (userContextLoading) {
    return (
      <SafeAreaView style={customStyles.container}>
        <View style={{ padding: 20, alignItems: 'center' }}>
          <ActivityIndicator />
        </View>
      </SafeAreaView>
    );
  }

  // Restricted category (e.g. GBV): only holders of the role may open it.
  const categoryId = issueData?._raw?.category || issueData?.category;
  const category = categories.find((item) => item.id === categoryId) || null;
  if (!canAccessIssue(issueData, category, userContext)) {
    return (
      <SafeAreaView style={customStyles.container}>
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ fontSize: 16, color: 'gray', textAlign: 'center' }}>
            {t('issue_restricted_category')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={customStyles.container}>
      <Content
        issue={issueData}
        categories={categories}
        types={types}
        statuses={statuses}
        ageGroups={ageGroups}
        citizenGroups={citizenGroups}
        regions={regions}
        projects={projects}
        users={users}
      />
    </SafeAreaView>
  );
};

// Enhanced withObservables to get specific issue and all lookup data
const enhance = withObservables(['route'], ({ route }) => {
  const issueId = route?.params?.issueId || route?.params?.item?.id;

  try {
    const observables = {
      // Lookup data for label resolution - all reactive observables
      categories: watermelonManager.getDatabase().get('grm_issue_categories').query().observe(),
      types: watermelonManager.getDatabase().get('grm_issue_types').query().observe(),
      statuses: watermelonManager.getDatabase().get('grm_issue_statuses').query().observe(),
      ageGroups: watermelonManager.getDatabase().get('grm_issue_age_groups').query().observe(),
      citizenGroups: watermelonManager
        .getDatabase()
        .get('grm_issue_citizen_groups')
        .query()
        .observe(),
      regions: watermelonManager.getDatabase().get('grm_administrative_regions').query().observe(),
      projects: watermelonManager.getDatabase().get('grm_projects').query().observe(),
      users: watermelonManager.getDatabase().get('users').query().observe(),
    };

    // If we have an issueId, observe the specific issue
    if (issueId) {
      observables.issue = watermelonManager
        .getDatabase()
        .get('grm_issues')
        .query(Q.where('id', issueId))
        .observe();
    }

    return observables;
  } catch (error) {
    console.error('Error setting up IssueDetail observables:', error);
    return {
      issue: { subscribe: () => ({ unsubscribe: () => {} }) },
      categories: { subscribe: () => ({ unsubscribe: () => {} }) },
      types: { subscribe: () => ({ unsubscribe: () => {} }) },
      statuses: { subscribe: () => ({ unsubscribe: () => {} }) },
      ageGroups: { subscribe: () => ({ unsubscribe: () => {} }) },
      citizenGroups: { subscribe: () => ({ unsubscribe: () => {} }) },
      regions: { subscribe: () => ({ unsubscribe: () => {} }) },
      projects: { subscribe: () => ({ unsubscribe: () => {} }) },
      users: { subscribe: () => ({ unsubscribe: () => {} }) },
    };
  }
});

export default enhance(IssueDetail);
