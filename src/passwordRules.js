// Merchant login password rules — same as the server (AleosSR/src/utils/password.js):
// 8 to 72 characters, at least one letter and one number.
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72

// Returns what's wrong with the password (and its confirmation), or '' when it's fine
export function checkPassword(password, confirm) {
  if (!password) return 'Please enter a password.'
  if (password.length < PASSWORD_MIN) return `Password must be at least ${PASSWORD_MIN} characters.`
  if (password.length > PASSWORD_MAX) return `Password must be at most ${PASSWORD_MAX} characters.`
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Password must have at least one letter and one number.'
  if (password !== confirm) return 'The two passwords don’t match.'
  return ''
}
