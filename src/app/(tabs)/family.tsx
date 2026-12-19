import { useRouter } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { confirmAsk } from '@/lib/confirm';
import { useData } from '@/lib/data';
import { devBuild, diagnosticUnlocked, openDevSurface, showDevSurfaces, useSecretTap } from '@/lib/diagnosticAccess';
import { env } from '@/lib/config';
import { downloadText } from '@/lib/download';
import { dayCH, todayISO } from '@/lib/dates';
import { canManage, displayName, memberMark, ROLE_LABEL, type Role } from '@/lib/model';
import { askPermission, getPermission, type PermState } from '@/lib/reminders';
import { shareInvitation } from '@/lib/share';
import { exportSnapshot, loadJSON } from '@/lib/storage';
import { QUARANTINE_KEY } from '@/lib/preservation';
import { supabaseConfigured } from '@/lib/supabase';
import { translate } from '@/lib/i18n';
import { LOCALES } from '@/lib/workoutEngine';
import { Badge, Button, Card, Divider, Field, H2, ListItem, MemberMark, Muted, Row, Screen, Segmented, Spacer, Toggle, type IconName } from '@/ui/kit';
import { theme as t } from '@/ui/theme';


const SUPPORT_PAGE = 'https://mohamadalhabib92.github.io/familyfit/support/';

export default function FamilyTab() {
  const { family, members, me, invitations, createInvitation, revokeInvitation, prefs, setPrefs, hasDemo, removeDemo, session, signOut, wipe, deleteAccount, restoreSnapshot } = useData();
  const router = useRouter();
  const [role, setRole] = useState<Role>('parent');
  const [perm, setPerm] = useState<PermState>('undetermined');
  const [successor, setSuccessor] = useState<string | null>(null);
  const [accountMsg, setAccountMsg] = useState<string | null>(null);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [restoreText, setRestoreText] = useState('');
  const [restoreNote, setRestoreNote] = useState<string | null>(null);
  const [wipeMsg, setWipeMsg] = useState<string | null>(null);
  const [quarantineCount, setQuarantineCount] = useState(0);
  useEffect(() => {
    void loadJSON<unknown>(QUARANTINE_KEY, []).then((loaded) => {
      setQuarantineCount(loaded.ok && Array.isArray(loaded.value) ? loaded.value.length : 0);
    });
  }, []);
  const unlock = useSecretTap(() => {
    openDevSurface(() => {
      setPrefs((p) => ({ ...p, devConfigUnlocked: true }));
      router.push('/config');
    });
  });
  const otherAdults = members.filter((m) => !m.isMe && !m.isMinor);
  const soleAdmin = me?.role === 'admin' && members.filter((m) => m.role === 'admin').length <= 1;
  const needsTransfer = session?.mode === 'supabase' && soleAdmin && otherAdults.length > 0;
  useEffect(() => { void getPermission().then(setPerm); }, []);
  const manage = canManage(me?.role);
  const pending = invitations.filter((i) => i.status === 'pending' && i.expiresAt >= todayISO());
  return (
    <Screen>
      <Pressable onPress={unlock} accessibilityLabel={family?.name ?? 'Famille'}>
        <H2>{family?.name}</H2>
      </Pressable>
      <Card>
        {members.map((m, i) => (
          <Fragment key={m.id}>
            {i ? <Divider /> : null}
            <ListItem
              title={`${displayName(m, me)}${m.isMe ? ' (moi)' : ''}`}
              subtitle={`${ROLE_LABEL[m.role]}${m.isMinor ? ' · mineur protégé' : ''}${m.demo ? ' · démo' : ''} · motif ${memberMark(m).label}`}
              right={<MemberMark color={m.color} glyph={memberMark(m).glyph as IconName} label={memberMark(m).label} />}
              onPress={manage || m.isMe ? () => router.push({ pathname: '/member/[id]', params: { id: m.id } }) : undefined}
            />
          </Fragment>
        ))}
      </Card>
      {manage ? (
        <>
          <Button small variant="secondary" icon="person-add-outline" title="Ajouter un enfant (sans compte)" onPress={() => router.push({ pathname: '/member/[id]', params: { id: 'new' } })} />
          <Spacer />
          <H2>Inviter</H2>
          <Segmented options={(['parent', 'member', 'admin'] as Role[]).map((r) => ({ label: ROLE_LABEL[r], value: r }))} value={role} onChange={setRole} />
          <Spacer h={8} />
          <Row wrap>
            <Button icon="key-outline" title="Créer une invitation" onPress={async () => { const inv = await createInvitation(role); void shareInvitation(inv, family?.name ?? ''); }} />
            <Button variant="ghost" icon="enter-outline" title="J’ai un code" onPress={() => router.push({ pathname: '/join/[code]', params: { code: 'code' } })} />
          </Row>
          {!supabaseConfigured ? <Muted style={{ fontSize: 12, marginTop: 6 }}>Mode démo : un code ne peut être accepté que sur cet appareil.</Muted> : null}
          {pending.length ? (
            <Card style={{ marginTop: 10 }}>
              {pending.map((inv, i) => (
                <Fragment key={inv.id}>
                  {i ? <Divider /> : null}
                  <Row style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                    <View>
                      <Text selectable style={{ color: t.text, fontWeight: '800', letterSpacing: 3, fontSize: 18 }}>{inv.code}</Text>
                      <Muted style={{ fontSize: 12 }}>{ROLE_LABEL[inv.role]} · jusqu’au {dayCH(inv.expiresAt)}</Muted>
                    </View>
                    <Row>
                      <Button small variant="ghost" icon="share-outline" title="Partager" onPress={() => shareInvitation(inv, family?.name ?? '')} />
                      <Button small variant="ghost" icon="close" title="Révoquer" onPress={() => revokeInvitation(inv.id)} />
                    </Row>
                  </Row>
                </Fragment>
              ))}
            </Card>
          ) : null}
        </>
      ) : (
        <Button variant="ghost" icon="enter-outline" title="J’ai un code d’invitation" onPress={() => router.push({ pathname: '/join/[code]', params: { code: 'code' } })} />
      )}
      <Spacer />
      <H2>Réglages</H2>
      <Segmented label={translate(prefs.locale, 'settings.language')} options={LOCALES.map((locale) => ({ label: locale.toUpperCase(), value: locale }))} value={prefs.locale} onChange={(v) => setPrefs((p) => ({ ...p, locale: v }))} />
      <Segmented label={translate(prefs.locale, 'settings.appearance')} options={(['system', 'light', 'dark'] as const).map((value) => ({ label: translate(prefs.locale, value === 'system' ? 'settings.system' : value === 'light' ? 'settings.light' : 'settings.dark'), value }))} value={prefs.colorScheme} onChange={(v) => setPrefs((p) => ({ ...p, colorScheme: v, finish: 'classic' }))} />
      <Segmented label={translate(prefs.locale, 'settings.finish')} options={(['classic', 'verre', 'verre-or'] as const).map((value) => ({ label: translate(prefs.locale, value === 'classic' ? 'settings.classic' : value === 'verre' ? 'settings.verre' : 'settings.verreOr'), value }))} value={prefs.finish} onChange={(v) => setPrefs((p) => ({ ...p, finish: v }))} />
      <Toggle label={translate(prefs.locale, 'settings.haptics')} value={prefs.haptics} onChange={(v) => setPrefs((p) => ({ ...p, haptics: v }))} />
      <Toggle label="Afficher la date hégirienne" value={prefs.showHijri} onChange={(v) => setPrefs((p) => ({ ...p, showHijri: v }))} />
      {prefs.showHijri ? (
        <Segmented label="Ajustement hégirien (jours, observation locale)" options={[-2, -1, 0, 1, 2].map((n) => ({ label: n > 0 ? `+${n}` : String(n), value: n }))} value={prefs.hijriOffset} onChange={(v) => setPrefs((p) => ({ ...p, hijriOffset: v }))} />
      ) : null}
      <Toggle label="Texte large" value={prefs.largeText} onChange={(v) => setPrefs((p) => ({ ...p, largeText: v }))} hint="Agrandit le texte. Le réglage du téléphone peut encore aller jusqu’à 200 %." />
      <Spacer h={8} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ color: t.text, fontWeight: '600' }}>Rappels locaux</Text>
          <Badge label={perm === 'granted' ? 'Autorisés' : perm === 'denied' ? 'Refusés' : perm === 'unsupported' ? 'App mobile' : 'À autoriser'} tone={perm === 'granted' ? 'success' : perm === 'denied' ? 'danger' : 'neutral'} />
        </Row>
        <Muted style={{ fontSize: 13, marginTop: 4 }}>
          {perm === 'unsupported' ? 'Les rappels fiables nécessitent l’app iOS / Android. La version web n’envoie pas de rappels.' : perm === 'denied' ? 'Autorisez les notifications dans les réglages du téléphone.' : 'Rappels des rituels et événements, générés sur l’appareil.'}
        </Muted>
        {perm === 'undetermined' ? <Button small title="Autoriser" onPress={async () => setPerm(await askPermission())} style={{ marginTop: 8 }} /> : null}
      </Card>
      <Card>
        <ListItem icon="shield-checkmark-outline" title="Vie privée & mineurs" onPress={() => router.push('/privacy')} />
        <ListItem
          icon="mail-outline"
          title="Assistance"
          subtitle={env('EXPO_PUBLIC_SUPPORT_EMAIL', process.env.EXPO_PUBLIC_SUPPORT_EMAIL).configured ? 'Écrire à l’assistance' : 'Page d’assistance'}
          onPress={() => {
            const mail = env('EXPO_PUBLIC_SUPPORT_EMAIL', process.env.EXPO_PUBLIC_SUPPORT_EMAIL);
            void Linking.openURL(mail.configured && mail.value?.includes('@') ? `mailto:${mail.value}` : SUPPORT_PAGE);
          }}
        />
        {showDevSurfaces(devBuild()) && diagnosticUnlocked(prefs.devConfigUnlocked) ? (
          <ListItem icon="settings-outline" title="Diagnostic" subtitle={supabaseConfigured ? 'Clés présentes' : 'Mode essai local'} onPress={() => router.push('/config')} />
        ) : null}
        <ListItem
          icon="download-outline"
          title="Exporter mes données (JSON)"
          subtitle={exportNote ?? 'Instantané local : comptes et condensé. Session et jetons retirés.'}
          onPress={async () => {
            const snap = await exportSnapshot();
            await downloadText(`familyfit-${todayISO()}.json`, JSON.stringify(snap, null, 2), 'application/json');
            const listed = Object.values(snap.counts).reduce<number>((sum, n) => sum + (typeof n === 'number' ? n : 0), 0);
            setExportNote(`Instantané exporté · ${listed} éléments comptés · condensé ${snap.sha256.slice(0, 12)}. Session et jetons absents.`);
          }}
        />
        <Field
          label="Restaurer un instantané JSON"
          hint="Collez le fichier exporté. L’état actuel est sauvegardé avant toute écriture. La session de cet appareil reste."
          value={restoreText}
          onChangeText={setRestoreText}
          multiline
        />
        <Button
          variant="secondary"
          title="Restaurer après sauvegarde"
          onPress={() => confirmAsk(
            'Sauvegarder l’état actuel, puis restaurer ce JSON ? La session locale n’est pas remplacée. En cas d’échec, la copie d’avant reste sur l’appareil.',
            () => {
              void restoreSnapshot(restoreText).then((result) => setRestoreNote(result.message));
            },
            'Restaurer',
          )}
        />
        {restoreNote ? <Muted style={{ marginTop: 8 }}>{restoreNote}</Muted> : null}
        {quarantineCount > 0 ? (
          <ListItem icon="archive-outline" title="Copies mises de côté" subtitle={`${quarantineCount} donnée(s) illisible(s) conservée(s) jusqu’à un effacement confirmé.`} />
        ) : null}
        {hasDemo ? <ListItem icon="flask-outline" title="Supprimer les données démo" onPress={() => confirmAsk('Supprimer les données d’exemple ?', removeDemo)} /> : null}
        {session?.mode === 'supabase' ? null : (
          <ListItem icon="log-in-outline" title="Connexion facultative" subtitle="Les séances marchent sans compte. La connexion sert plus tard, pour synchroniser." onPress={() => router.push('/auth')} />
        )}
        <ListItem icon="log-out-outline" title="Se déconnecter" subtitle={session?.contact || (session?.trial ? 'Mode essai' : undefined)} onPress={signOut} />
        <ListItem icon="trash-outline" title="Supprimer toutes les données" subtitle="Cet appareil seulement" onPress={() => confirmAsk('Supprimer définitivement toutes les données de cet appareil ?', () => { void wipe().then((r) => setWipeMsg(r.message)); })} />
        {wipeMsg ? <Text accessibilityRole="alert" style={{ color: t.danger, marginTop: 8 }}>{wipeMsg}</Text> : null}
      </Card>
      <H2>Compte</H2>
      <Card>
        <Muted>
          {session?.mode === 'supabase'
            ? 'Supprime le compte en ligne et les données de cet appareil. S’il reste d’autres adultes, un administrateur doit être désigné avant.'
            : 'Il n’y a pas de compte en ligne. Cette action efface les données de cet appareil.'}
        </Muted>
        {needsTransfer ? (
          <>
            <Spacer h={8} />
            <Muted style={{ marginTop: 8 }}>Le successeur est la fiche du membre dans la famille, pas l’identifiant de son compte.</Muted>
            <Segmented
              label="Nouvel administrateur"
              options={otherAdults.map((m) => ({ label: displayName(m, me), value: m.id }))}
              value={successor ?? otherAdults[0]?.id ?? ''}
              onChange={setSuccessor}
            />
          </>
        ) : null}
        {accountMsg ? <Muted style={{ marginTop: 8 }}>{accountMsg}</Muted> : null}
        <Button
          variant="danger"
          title="Supprimer mon compte"
          onPress={() => {
            const target = needsTransfer ? (successor ?? otherAdults[0]?.id) : undefined;
            confirmAsk(
              session?.mode === 'supabase'
                ? 'Supprimer le compte en ligne et les données de cet appareil ? Cette action est irréversible.'
                : 'Supprimer les données de cet appareil ? Il n’y a pas de compte en ligne. Cette action est irréversible.',
              () => {
                void deleteAccount(target).then((r) => {
                  setAccountMsg(r.message);
                  if (r.ok) router.replace('/');
                });
              },
              'Supprimer le compte',
            );
          }}
          style={{ marginTop: 12 }}
        />
      </Card>
    </Screen>
  );
}
