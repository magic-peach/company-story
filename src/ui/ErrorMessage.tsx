import type { AppError } from '../data/types.ts'

export function ErrorMessage({ error }: { error: AppError }) {
  return (
    <div className="error" role="alert">
      <p className="error-title">{error.title}</p>
      <p>{error.detail}</p>
    </div>
  )
}
