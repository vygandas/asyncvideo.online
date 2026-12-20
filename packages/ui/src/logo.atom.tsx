import type { Brand } from '@asyncvideo/contracts/brand.model'
interface LogoProps {
  brand?: Brand
}
export const Logo = ({ brand }: LogoProps) => {
  return (
    <div className="logo">
      {brand?.logo ? (
        <img src={brand.logo} alt="" />
      ) : (
        <svg viewBox="0 0 40 40">
          <path fill="currentColor" d="M3 19 10 5Q12 1 17 4L36 16Q41 20 36 24L17 36Q12 39 10 35L3 21Z" />
          <path d="M13 13v14l12-7z" fill="#fff" />
        </svg>
      )}
      {brand?.name || 'Asyncvideo'}
    </div>
  )
}
