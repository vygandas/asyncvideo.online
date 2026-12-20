import dynamic from 'next/dynamic'
export default dynamic(() => import('@asyncvideo/ui'), { ssr: false })
