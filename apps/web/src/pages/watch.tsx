import dynamic from 'next/dynamic'
export default dynamic(() => import('../watch.container'), { ssr: false })
