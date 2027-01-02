import { useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { Facts, FactSection } from '@/components/fact-section'
import { FormDialog, TextField } from '@/components/form-dialog'
import { HealthPersonSection } from '@/components/health-person-section'
import { ImageField } from '@/components/image-field'
import { PageHeader } from '@/components/page-header'
import { PasswordSection } from '@/components/password-section'
import { ProfileAvatar } from '@/components/profile-avatar'
import { SignOutButton } from '@/components/sign-out-button'
import { Button } from '@/components/ui/button'
import { fullName } from '@/lib/contact'
import { CONNECTION_ERROR } from '@/lib/messages'
import { type Profile, saveProfile, useProfile } from '@/lib/profile'

/** Pixels, enough for a small round picture. */
const PHOTO_SIZE = 400

export function ProfilePage() {
  const profile = useProfile()
  const [editing, setEditing] = useState(false)

  return (
    <>
      <PageHeader title="Profil" />
      {profile && (
        <div className="mb-4 flex flex-col items-center gap-3 text-center">
          <ProfileAvatar profile={profile} className="size-24 text-3xl" />
          <h2 className="max-w-full font-heading text-xl font-medium break-words">
            {fullName(profile)}
          </h2>
        </div>
      )}
      <div className="grid gap-6">
        {profile && (
          <FactSection
            title="Angaben"
            action={
              <Button variant="ghost" className="h-10" onClick={() => setEditing(true)}>
                Ändern
              </Button>
            }
          >
            <Facts
              facts={[
                ['Vorname', profile.first_name],
                ['Nachname', profile.last_name],
                ['E-Mail', profile.email],
              ]}
            />
          </FactSection>
        )}
        <HealthPersonSection />
        <PasswordSection />
        <SignOutButton />
      </div>
      {profile && editing && <ProfileDialog profile={profile} onClose={() => setEditing(false)} />}
    </>
  )
}

function ProfileDialog({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const [firstName, setFirstName] = useState(profile.first_name)
  const [lastName, setLastName] = useState(profile.last_name)
  const [image, setImage] = useState<Blob | null>()
  const [position, setPosition] = useState(profile.image_position)
  const [failed, setFailed] = useState(false)

  async function save() {
    setFailed(false)
    try {
      await saveProfile(profile, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        image_position: position,
        image,
      })
    } catch (error) {
      setFailed(true)
      throw error
    }
  }

  return (
    <FormDialog
      title="Profil bearbeiten"
      disabled={!firstName.trim()}
      onSubmit={save}
      onClose={onClose}
    >
      <ImageField
        round
        maxSize={PHOTO_SIZE}
        path={profile.image_path}
        value={image}
        onChange={setImage}
        position={position}
        onChangePosition={setPosition}
      />
      <TextField
        label="Vorname"
        autoCapitalize="words"
        autoComplete="given-name"
        value={firstName}
        onChange={setFirstName}
      />
      <TextField
        label="Nachname"
        autoCapitalize="words"
        autoComplete="family-name"
        value={lastName}
        onChange={setLastName}
      />
      {failed && <ErrorText>{CONNECTION_ERROR}</ErrorText>}
    </FormDialog>
  )
}
