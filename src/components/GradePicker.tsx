import { StyleSheet, Text, View } from 'react-native';
import { useT } from '@/i18n';
import { themed } from '@/theme';
import { Control } from './Control';
import type { Grade } from '@/store/userStore';

const grades: Grade[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 'applicant'];

export function GradePicker({ value, onChange }: { value?: Grade; onChange: (grade: Grade, label: string) => void }) {
  const t = useT();
  const styles = useStyles();
  return (
    <View style={styles.grid}>
      {grades.map((grade) => {
        const label = grade === 'applicant' ? t('obGraduated') : t('gradeN', { n: grade });
        const selected = grade === value;
        return (
          <Control key={grade} tone={selected ? 'primary' : 'plain'} accessibilityLabel={label}
            accessibilityState={{ selected }} onPress={() => onChange(grade, label)}
            style={[styles.item, grade === 'applicant' && styles.wide]}>
            <Text style={[styles.text, selected && styles.selected]}>{grade === 'applicant' ? label : grade}</Text>
          </Control>
        );
      })}
    </View>
  );
}

const useStyles = themed(c => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  item: { minWidth: 40, flexBasis: '13%', flexGrow: 1, minHeight: 44, paddingVertical: 7, alignItems: 'center', justifyContent: 'center' },
  wide: { flexBasis: '100%' },
  text: { color: c.text, fontSize: 15, fontWeight: '600' },
  selected: { color: c.primaryText },
}));
