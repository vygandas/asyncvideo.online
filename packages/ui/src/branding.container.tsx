import { api, message } from '@asyncvideo/api-client'

import { brandSchema, type Brand } from '@asyncvideo/contracts/brand.model'
import { ImagePlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Logo } from './logo.atom'

interface BrandingProps {
  brand: Brand
  update: (brand: Brand) => void
  notify: (text: string) => void
}
export const Branding = ({ brand, update, notify }: BrandingProps) => {
  const [draft, setDraft] = useState(brand)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    try {
      update(brandSchema.parse(await api('/brand', 'PUT', draft)))
      notify('Branding saved')
    } catch (e) {
      notify(message(e))
    }
  }
  return (
    <form className="panel stack settings" onSubmit={save}>
      <p>Your logo and name appear on the sign-in and watch pages.</p>
      <div className="preview">
        <Logo brand={draft} />
      </div>
      <label>
        Organization name
        <input
          className="brand-name-input"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          required
          maxLength={48}
        />
      </label>
      <div className="row">
        <label className="btn">
          <ImagePlus />
          Upload logo
          <input
            className="brand-logo-input"
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              if (file.size > 256000) return notify('Choose an image under 250 KB')
              const reader = new FileReader()
              reader.onload = () => setDraft({ ...draft, logo: String(reader.result) })
              reader.readAsDataURL(file)
            }}
          />
        </label>
        {draft.logo && (
          <button
            className="brand-remove-button"
            type="button"
            onClick={() => setDraft({ ...draft, logo: '' })}
          >
            Remove
          </button>
        )}
      </div>
      <small>PNG, JPEG or WebP up to 250 KB</small>
      <button className="brand-save-button primary">Save changes</button>
    </form>
  )
}
