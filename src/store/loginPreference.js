// Remembers in this browser whether the member who last used it has a password, so the login page can open on
// "Use Password" for them. Only that yes/no is kept — never the password, mobile number or email.
const KEY = 'aleos_member_has_password'

export function rememberMemberHasPassword(hasPassword) {
  try {
    if (hasPassword) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    // Storage blocked (e.g. private mode): the login page just opens on OTP
  }
}

export function memberHadPassword() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
