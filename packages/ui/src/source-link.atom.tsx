import type { Brand } from '@asyncvideo/contracts/brand.model'
interface SourceLinkProps {
  brand?: Brand
}
export const SourceLink = ({ brand }: SourceLinkProps) => {
  return brand?.source ? (
    <a className="source" href={brand.source} target="_blank" rel="noreferrer">
      Source code
    </a>
  ) : null
}
