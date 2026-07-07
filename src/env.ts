export const requireEnv = (name: string): string => {
  const value = process.env[name]

  if (!value) {
    throw new Error(`Missing required env var ${name}. See .env.example.`)
  }

  return value
}
