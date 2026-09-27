import React, { useState, useEffect, useContext } from 'react';
import { SafeAreaView, ScrollView } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import withObservables from '@nozbe/with-observables';
import watermelonManager from '../../../database/watermelonManager';
import { DataContext } from '../../../providers/DataProvider';
import { AuthContext } from '../../../providers/AuthProvider';
import { colors } from '../../../utils/colors';
import { styles } from './SearchBarGrm.style';
import Content from './containers';

const SearchBarGrm = ({ issues = [], types = [], statuses = [] }) => {
  const { dataManager } = useContext(DataContext);
  const { credentials } = useContext(AuthContext);
  const username = credentials?.username;
  const [loading, setLoading] = useState(true);
  const [eadl, setEadl] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        // Get representative data from DataManager
        // This replaces the PouchDB useView('eadl/by_representative_email')
        if (dataManager && username) {
          try {
            // For now, create a representative object from username
            // This should be enhanced to fetch actual representative data from Frappe
            const mockRepresentative = {
              _id: username,
              email: username,
              name: username,
              user_id: username,
            };
            setEadl([mockRepresentative]);
          } catch (error) {
            console.warn('Error loading representative data:', error);
            // Fallback to basic representative data
            const fallbackRepresentative = {
              _id: username,
              email: username,
              name: username,
            };
            setEadl([fallbackRepresentative]);
          }
        }
      } catch (error) {
        console.error('Error loading SearchBarGrm data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [dataManager, username]);

  if (loading || !eadl) {
    return <ActivityIndicator style={{ marginTop: 50 }} color={colors.primary} size="small" />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView>
        <Content issues={issues} types={types} statuses={statuses} eadl={eadl?.[0]} />
      </ScrollView>
    </SafeAreaView>
  );
};

// Enhanced component with reactive WatermelonDB queries
const enhance = withObservables(['representative'], () => {
  try {
    return {
      issues: watermelonManager.observeIssues({}), // Get all issues reactively
      // The rows show a type and a status, and the issue record only stores
      // their ids - without these the search results rendered blank labels.
      types: watermelonManager.getDatabase().get('grm_issue_types').query().observe(),
      statuses: watermelonManager.getDatabase().get('grm_issue_statuses').query().observe(),
      // Note: representative data is now handled in the component state
    };
  } catch (error) {
    console.error('Error setting up WatermelonDB observables for SearchBarGrm:', error);
    // Return empty observable as fallback
    return {
      issues: watermelonManager.database.collections.get('issues').query().observe(),
    };
  }
});

export default enhance(SearchBarGrm);
