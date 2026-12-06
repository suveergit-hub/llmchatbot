import crypto from 'node:crypto'
try{
    process.loadEnvFile('.env')
}catch{

}

function getMasterKey(): Buffer {
  const hex = process.env.ARBOR_ENCRYPTION_KEY ?? ''
  const key = Buffer.from(hex, 'hex')
  if (key.length !== 32) {
    throw new Error('ARBOR_ENCRYPTION_KEY must be a 64-character hex string in .env')
  }
  return key
}

function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err)
      else resolve(derivedKey)
    })
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = await deriveKey(password, salt)
  return `${salt}:${derived.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, expectedHex] = stored.split(':')
  if (!salt || !expectedHex) return false

  const derived = await deriveKey(password, salt)
  const expected = Buffer.from(expectedHex, 'hex')
  if (derived.length !== expected.length) return false

  return crypto.timingSafeEqual(derived, expected)
}

export function encryptSecret(plaintext: string): string {
    const iv = crypto.randomBytes(12)
    const key = getMasterKey()
    const cipher = crypto.createCipheriv('aes-256-gcm',key , iv)
    const encrypted = cipher.update(plaintext, 'utf8', 'hex') + cipher.final('hex');
    const tag = cipher.getAuthTag()
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`
}

export function decryptSecret(payload: string): string {
const [ivhex,taghex,encrypted] = payload.split(':')
if(!ivhex || !taghex || !encrypted)
throw new Error('Invalid encrypted secret')
const iv = Buffer.from(ivhex,'hex')
const tag = Buffer.from(taghex,'hex')
const decipher =  crypto.createDecipheriv('aes-256-gcm',getMasterKey(),iv)
decipher.setAuthTag(tag)
const decrypted = decipher.update(encrypted,'hex','utf8')+decipher.final('utf8')
return decrypted

}

export function createSessionToken(): string{
    const sessiontoken = crypto.randomBytes(32).toString('hex')
    return sessiontoken
}

export function hashToken(token: string): string{

   return crypto.createHash('sha256').update(token).digest('hex')
}