import { buildQuiz, colors, useSeasonStats, useTable } from '@kiwanja/client';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Ionicons } from '@/components/ui';

/** "UPL Quiz": three quick questions built from this week's real table and stats. */
export function QuizCard() {
  const table = useTable();
  const stats = useSeasonStats();
  const quiz = useMemo(() => buildQuiz(table.data?.rows, stats.data), [table.data, stats.data]);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  if (!quiz.length) return null;
  const done = quiz.every((_, i) => answers[i] != null);
  const score = quiz.filter((q, i) => answers[i] === q.answer).length;
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={styles.icon}>
          <Ionicons name="help-circle" size={20} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>UPL Quiz</Text>
          <Text style={styles.sub}>Built from this week&apos;s table and stats</Text>
        </View>
        {done ? (
          <Pressable onPress={() => setAnswers([])} hitSlop={8}>
            <Text style={{ color: colors.pitch, fontWeight: '700' }}>Again</Text>
          </Pressable>
        ) : null}
      </View>
      {quiz.map((q, qi) => (
        <View key={qi} style={{ gap: 8 }}>
          <Text style={styles.q}>
            {qi + 1}. {q.q}
          </Text>
          <View style={styles.grid}>
            {q.options.map((o, oi) => {
              const picked = answers[qi];
              const shown = picked != null;
              const right = oi === q.answer;
              return (
                <Pressable
                  key={o}
                  disabled={shown}
                  onPress={() => setAnswers((a) => Object.assign([...a], { [qi]: oi }))}
                  style={[styles.opt, shown && right && styles.right, shown && !right && picked === oi && styles.wrong, shown && !right && picked !== oi && { opacity: 0.45 }]}
                >
                  <Text style={[styles.optText, shown && right && { color: colors.winDark }, shown && !right && picked === oi && { color: colors.clay }]} numberOfLines={2}>
                    {o}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {done ? (
        <View style={styles.score}>
          <Text style={{ color: colors.pitchDark, fontWeight: '800', textAlign: 'center' }}>
            You scored {score} out of {quiz.length}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  icon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 12, color: colors.muted },
  q: { fontSize: 14, fontWeight: '700', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opt: { width: '48%', flexGrow: 1, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 10, paddingVertical: 10 },
  optText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  right: { backgroundColor: colors.winLight, borderColor: colors.win },
  wrong: { backgroundColor: colors.clayLight, borderColor: colors.clay },
  score: { backgroundColor: colors.pitchLight, borderRadius: 12, padding: 10 },
});
