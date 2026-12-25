import { useState } from 'react'
import { api } from '../api'
import { checkPassword, PASSWORD_MIN } from '../passwordRules'
import Icon from './Icon'
import { btnPrimary, btnSecondary, errorBoxClass, inputClass, labelClass } from './ui'

// The member's login password: "Set a password" until they have one, "Change" after that.
// onSaved(member) gets the updated member; onExpired is called when their login has expired.
export default function MemberPassword({ member, token, onSaved, onExpired }) {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const { hasPassword } = member
  const loginWith = [member.mobile && 'mobile number', member.email && 'email'].filter(Boolean).join(' or ')

  function close() {
    setOpen(false)
    setCurrent('')
    setPassword('')
    setConfirm('')
    setError('')
  }

  async function save(e) {
    e.preventDefault()
    setError('')
    if (hasPassword && !current) return setError('Please enter your current password.')
    const problem = checkPassword(password, confirm)
    if (problem) return setError(problem)
    setSaving(true)
    try {
      const res = await api('/members/me/password', {
        method: 'PATCH',
        token,
        body: { ...(hasPassword && { currentPassword: current }), newPassword: password },
      })
      close()
      onSaved(res.member)
    } catch (err) {
      if (err.status === 401) onExpired()
      else setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mb-5 rounded-xl border border-brand-blue/30 bg-brand-light p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-bold text-brand-navy">
            <Icon name="key" className="h-4 w-4 shrink-0" />
            {hasPassword ? 'Login password' : 'Set a password'}
          </div>
          <p className="mt-1 mb-0 text-xs text-slate-500">
            {hasPassword
              ? `You can log in with your ${loginWith} and password, or with an OTP.`
              : `Log in faster next time with your ${loginWith} and a password. OTP login will still work.`}
          </p>
        </div>
        {!open && (
          <button
            type="button"
            className={`${hasPassword ? btnSecondary : btnPrimary} shrink-0 whitespace-nowrap`}
            onClick={() => setOpen(true)}
          >
            {hasPassword ? 'Change' : 'Set Password'}
          </button>
        )}
      </div>

      {open && (
        <form onSubmit={save} className="mt-4">
          {error && <div className={errorBoxClass}>{error}</div>}
          {hasPassword && (
            <>
              <label htmlFor="member-current-password" className={labelClass}>
                Current Password
              </label>
              <input
                id="member-current-password"
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className={inputClass}
              />
            </>
          )}
          <label htmlFor="member-new-password" className={labelClass}>
            New Password
          </label>
          <input
            id="member-new-password"
            type="password"
            autoComplete="new-password"
            placeholder={`At least ${PASSWORD_MIN} characters, a letter and a number`}
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
          <label htmlFor="member-confirm-password" className={labelClass}>
            Confirm New Password
          </label>
          <input
            id="member-confirm-password"
            type="password"
            autoComplete="new-password"
            maxLength={72}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputClass}
          />
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary} disabled={saving}>
              {saving ? 'Saving…' : 'Save Password'}
            </button>
            <button type="button" className={btnSecondary} onClick={close} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
