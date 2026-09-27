import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import dayjs from '../../../../utils/dayjs';
import { colors } from '../../../../utils/colors';
import { useCitizenPrivacy } from '../../../../hooks/useCitizenPrivacy';
import { createLookupMap } from '../../../../utils/issueDetailUtils';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    marginTop: StatusBar.currentHeight || 0,
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  item: {
    flex: 1,
    padding: 20,
    paddingBottom: 5,
    marginVertical: 8,
    marginHorizontal: 5,
    borderBottomWidth: 1,
    borderColor: colors.lightgray,
  },
  title: {
    fontFamily: 'Poppins_400Regular',
    // fontSize: 12,
    fontWeight: 'bold',
    fontStyle: 'normal',
    // lineHeight: 10,
    letterSpacing: 0,
    // textAlign: "left",
    color: '#707070',
  },
  subTitle: {
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
    fontWeight: 'normal',
    fontStyle: 'normal',
    letterSpacing: 0,
    // textAlign: "left",
    // color: '#707070',
  },
  statisticsText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 11,
    fontWeight: 'bold',
    fontStyle: 'normal',
    letterSpacing: 0,
    textAlign: 'left',
    color: '#707070',
  },
  list__container: {
    margin: 10,
    height: '85%',
    width: '95%',
  },
});

// definition of the Item, which will be rendered in the FlatList
const Item = ({ item, onPress, typeMap, statusMap }) => {
  const { t } = useTranslation();
  // Decorated accessors on the model are camelCase; the snake_case columns
  // live on `_raw`. Reading `item.tracking_code` straight off the model gave
  // undefined, which is why every row showed an empty reference and status.
  const raw = item._raw || item;
  // This list is reached from the header magnifier and is scoped by region,
  // not by assignment, so it shows other officers' issues - including
  // confidential ones. It has no userContext, so the hook falls back to the
  // signed-in credentials.
  const { maskCitizenName } = useCitizenPrivacy();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.item]}>
      <View style={styles.itemContainer}>
        <View>
          <Text style={[styles.title]}>
            {typeMap.get(raw.issue_type) || t('information_not_available')} - {t('label_reference')}{' '}
            {raw.tracking_code || raw.id}
          </Text>
          <Text style={[styles.subTitle]} numberOfLines={1}>
            {raw.title || raw.description}
          </Text>
          <Text style={[styles.subTitle]}>
            {maskCitizenName(raw, raw.citizen, t('anonymous'))}
            {raw.intake_date ? `, ${dayjs(raw.intake_date).format('DD-MMM-YYYY')}` : ''}
          </Text>
          <Text style={styles.subTitle}>
            {t('status_label')}:{' '}
            <Text style={{ color: colors.primary }}>
              {statusMap.get(raw.status) || t('information_not_available')}
            </Text>
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right-circle" size={24} color={colors.primary} />
      </View>
    </TouchableOpacity>
  );
};

const searchFilter = (model, searchPhrase) => {
  const issue = model?._raw || model;
  if (issue) {
    // Both sides are folded. Only the phrase used to be lower-cased, so a
    // search for "rdap" was compared against "RDAP-260727-6708" and matched
    // nothing - the screen looked empty for every query a user would type.
    const phrase = searchPhrase.trim().toLowerCase();
    if (!phrase) return true;
    return (
      issue.tracking_code?.toLowerCase().includes(phrase) ||
      issue.internal_code?.toLowerCase().includes(phrase) ||
      false
    );
  }
  return false;
};

// the filter
const List = ({ searchPhrase, eadl, navigation, setClicked, data, types = [], statuses = [] }) => {
  const typeMap = useMemo(() => createLookupMap(types, 'typeName'), [types]);
  const statusMap = useMemo(() => createLookupMap(statuses, 'statusName'), [statuses]);

  const renderItem = ({ item }) => {
    if (searchFilter(item, searchPhrase, eadl)) {
      return (
        <Item
          item={item}
          typeMap={typeMap}
          statusMap={statusMap}
          onPress={() =>
            navigation.navigate('IssueDetailTabs', {
              item,
              merge: true,
            })
          }
        />
      );
    }
    return null;
  };

  return (
    <SafeAreaView style={styles.list__container}>
      <View
        onStartShouldSetResponder={() => {
          setClicked(false);
        }}
      >
        <FlatList
          data={data}
          renderItem={renderItem}
          keyExtractor={(item) => item.id || item._raw?.id}
        />
      </View>
    </SafeAreaView>
  );
};

export default List;
