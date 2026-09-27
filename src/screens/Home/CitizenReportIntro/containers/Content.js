import { useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dimensions, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { withObservables } from '@nozbe/watermelondb/react';
import CrowdImage from '../../../../../assets/crowd.svg';
import { colors } from '../../../../utils/colors';
import { logger } from '../../../../utils/logger';
import { styles } from './Content.styles';
import CustomDropDownPicker from '../../../../components/CustomDropDownPicker/CustomDropDownPicker';
import watermelonManager from '../../../../database/watermelonManager';

const screenWidth = Dimensions.get('window').width;

const theme = {
  roundness: 12,
  colors: {
    ...colors,
    background: 'white',
    placeholder: '#dedede',
    text: '#707070',
  },
};

const Content = ({ projects = [] }) => {
  const { t } = useTranslation();
  const navigation = useNavigation();

  // Log screen load
  React.useEffect(() => {
    logger.userAction('screen_load', 'CitizenReportIntro', {
      projectsCount: projects.length,
    });
  }, []);

  // Prepare project items for dropdown
  const projectItems = useMemo(
    () =>
      projects
        .filter((p) => p && p.id)
        .map((p) => ({ label: p.title || p.projectCode || p.id, value: p.id, _model: p })),
    [projects]
  );

  const [selectedProjectId, setSelectedProjectId] = useState(null);

  const selectedProject = useMemo(() => {
    const project = projects.find((p) => p.id === selectedProjectId);
    if (project) {
      return {
        id: project.id,
        title: project.title || project.projectCode,
        projectCode: project.projectCode,
        description: project.description,
        autoEscalationDays: project.autoEscalationDays,
      };
    }
    return null;
  }, [projects, selectedProjectId]);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'position' : null}>
        <View style={{ padding: 23 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <CrowdImage height={90} width={screenWidth * 0.3} />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={styles.title}>{t('welcome_citizen_input')}</Text>
            </View>
          </View>
          <Text style={styles.stepNote}>{t('intro_text_0')}</Text>
          <Text style={[styles.stepNote]}>{t('intro_text_1')}</Text>
          <Text style={styles.stepNote}>{t('intro_text_2')}</Text>
          <Text style={styles.stepNote}>{t('intro_text_3')}</Text>
          <Text style={styles.stepNote}>{t('intro_text_4')}</Text>
          <Text style={styles.stepNote}>{t('intro_text_5')}</Text>

          {/* Project selection */}
          {projectItems.length > 0 && (
            <View style={{ marginTop: 16 }}>
              <Text style={[styles.stepNote, { marginBottom: 8 }]}> {t('select_project')}</Text>
              <CustomDropDownPicker
                placeholder={t('select_project_placeholder')}
                items={projectItems}
                value={selectedProjectId}
                setPickerValue={setSelectedProjectId}
                schema={{ label: 'label', value: 'value' }}
              />
            </View>
          )}
          <Text style={styles.stepNote}>
            {selectedProject?.autoEscalationDays
              ? t('intro_text_6', { days: selectedProject.autoEscalationDays })
              : t('intro_text_6_no_project')}
          </Text>
        </View>

        <View style={{ paddingHorizontal: 50 }}>
          <Button
            theme={theme}
            style={{ alignSelf: 'center', margin: 0 }}
            labelStyle={{ color: 'white', fontFamily: 'Poppins_500Medium' }}
            mode="contained"
            disabled={!selectedProject}
            onPress={() => {
              if (selectedProject) {
                logger.userAction('project_selected', 'CitizenReportIntro', {
                  projectId: selectedProject.id,
                  projectTitle: selectedProject.title,
                  projectCode: selectedProject.projectCode,
                });

                navigation.navigate('CitizenReport', {
                  selectedProject: {
                    id: selectedProject.id,
                    title: selectedProject.title,
                    projectCode: selectedProject.projectCode,
                  },
                });
              }
            }}
          >
            {t('next')}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </ScrollView>
  );
};

// Enhance with observables for projects list
const enhance = withObservables([], () => ({
  projects: watermelonManager.getDatabase().get('grm_projects').query().observe(),
}));

export default enhance(Content);
