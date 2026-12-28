// More › Sheet layouts (ADR-326): the boards of the open piece or a saved project laid out on sheets.
import { t } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { phone } from './device';
import { Diagnostics } from './Diagnostics';
import { outputData } from './outputData';
import type { PlaceProps } from './places';
import { Sheets } from './Sheets';
import { readPriceRows } from './storedPrices';
import { SubjectPicker, useSubject } from './SubjectPicker';
import { themed } from './theme';

export default function SheetsScreen({ design }: PlaceProps) {
  const styles = useStyles();
  const picker = useSubject(design);
  const [fasteners] = useState(() => readPriceRows(phone.priceRows()).fasteners);
  const data = useMemo(() => outputData(picker.subject, fasteners), [picker.subject, fasteners]);
  const input = useMemo(
    () => (data.blocked ? undefined : { jobs: data.jobs(), rows: data.cutRows }),
    [data],
  );
  return (
    <Sheets
      input={input}
      materials={data.materials}
      header={
        <View style={styles.top}>
          <SubjectPicker picker={picker} />
          {data.blocked && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t('Fix the errors before sheets can be laid out.')}
            </Text>
          )}
          <Diagnostics model={data.model} />
        </View>
      }
    />
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    top: { padding: 16, gap: 10 },
    error: { fontSize: 14, color: colours.error },
  }),
);
