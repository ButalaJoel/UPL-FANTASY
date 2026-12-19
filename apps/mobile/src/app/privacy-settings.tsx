import { BRAND, PREFERENCE_KEYS, authApi, colors, errorMessage, useAuth } from '@kiwanja/client';
import { router } from 'expo-router';
import { useState } from 'react';
import { Share, Text, TextInput, View } from 'react-native';
import { Button, Card, Chip, Notice, Screen, Sheet, inputStyle, type } from '@/components/ui';
import { PolicyTabs } from '@/components/Legal';
import { storage } from '@/lib/storage';

/** Privacy settings: what's stored on this phone, download your data, delete your account (store + DPPA rules). */
export default function PrivacySettings() {
  const { user, signOut } = useAuth();
  const [cleared, setCleared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const clear = async () => {
    await Promise.all(PREFERENCE_KEYS.map((k) => storage.set(k, null)));
    setCleared(true);
  };
  const download = async () => {
    setErr(null);
    setBusy(true);
    try {
      const data = await authApi.exportData();
      await Share.share({ title: `${BRAND.name}: my data`, message: JSON.stringify(data, null, 2) });
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setDeleteErr(null);
    setDeleting(true);
    try {
      await authApi.deleteAccount(password);
      await clear();
      setConfirm(false);
      await signOut();
      router.replace('/');
    } catch (e) {
      setDeleteErr(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen>
      <PolicyTabs current="privacy-settings" />
      <Card style={{ gap: 8 }}>
        <Text style={type.h2}>Cookies</Text>
        <Text style={type.small}>{BRAND.name} uses no cookies, no analytics and no advertising, so there is nothing to accept or reject. A few small items stay on this phone to keep you signed in and remember your choices.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip label="Essential: always on" color={colors.pitch} textColor={colors.white} />
          <Chip label="Analytics: not used" />
          <Chip label="Advertising: not used" />
        </View>
        <Button variant="ghost" small title="See the full list" onPress={() => router.push('/cookies')} />
      </Card>
      <Card style={{ gap: 8 }}>
        <Text style={type.h3}>Clear remembered choices</Text>
        <Text style={type.small}>Forget the welcome screens and which news stories you have seen on this phone. You stay signed in.</Text>
        <Button variant="ghost" title={cleared ? 'Cleared' : 'Clear'} onPress={clear} />
      </Card>
      <Text style={[type.small, { marginTop: 4 }]}>Your rights under Uganda&apos;s Data Protection and Privacy Act, 2019.</Text>
      {user ? (
        <>
          <Card style={{ gap: 8 }}>
            <Text style={type.h3}>Download my data</Text>
            <Text style={type.small}>Everything we hold about you (account, profile, fantasy team, leagues, votes, notifications) as one file you can save or send.</Text>
            <Button variant="ghost" icon="download-outline" title="Download" loading={busy} onPress={download} />
            {err && <Notice tone="warn">{err}</Notice>}
          </Card>
          <Card style={{ gap: 8 }}>
            <Text style={type.h3}>Delete my account</Text>
            <Text style={type.small}>Permanently removes your account, fantasy team, league places and votes. This can&apos;t be undone.</Text>
            <Button icon="trash-outline" title="Delete account" onPress={() => setConfirm(true)} style={{ backgroundColor: colors.clay }} />
          </Card>
        </>
      ) : (
        <Card style={{ gap: 8 }}>
          <Text style={type.small}>Sign in to download your data or delete your account.</Text>
          <Button title="Sign in" onPress={() => router.push('/login')} />
        </Card>
      )}
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Delete your account?">
        <View style={{ gap: 10 }}>
          <Text style={type.small}>Your account, fantasy team, points history, league places and votes will be deleted for good. Leagues you created stay for their other members.</Text>
          <TextInput style={inputStyle} placeholder="Enter your password to confirm" placeholderTextColor={colors.muted} secureTextEntry value={password} onChangeText={setPassword} autoComplete="current-password" />
          {deleteErr && <Notice tone="warn">{deleteErr}</Notice>}
          <Button title="Delete for good" loading={deleting} disabled={!password} onPress={remove} style={{ backgroundColor: colors.clay }} />
          <Button variant="ghost" title="Cancel" onPress={() => setConfirm(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}
