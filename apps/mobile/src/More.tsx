// The More tab (ADR-326): the list of further places, and the one that is open.
import { t } from '@furniture-builder/i18n';
import { Suspense } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from './Button';
import { leave } from './leaveGuard';
import { PLACES, type PlaceProps } from './places';

export function More({
  open,
  onOpen,
  request,
  ...props
}: Omit<PlaceProps, 'go'> & {
  open?: string;
  onOpen: (id: string | undefined) => void;
  /** Changes when the open place is asked for again, so it starts over. */
  request: number;
}) {
  const place = PLACES.find((x) => x.id === open);
  if (!place)
    return (
      <ScrollView contentContainerStyle={styles.list}>
        {PLACES.map((x) => (
          <Button key={x.id} label={x.title()} onPress={() => onOpen(x.id)} />
        ))}
      </ScrollView>
    );
  return (
    <View style={styles.fill}>
      <View style={styles.back}>
        <Button label={t('Back to More')} onPress={() => leave(() => onOpen(undefined))} />
      </View>
      <Suspense>
        <place.Screen key={`${place.id}${request}`} {...props} go={onOpen} />
      </Suspense>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { padding: 16, gap: 8 },
  back: { flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 8 },
});
