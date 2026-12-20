import '@asyncvideo/ui/styles.css'
import '@fontsource-variable/inter'
import type { AppProps } from 'next/app'
import Head from 'next/head'
const Web = ({ Component, pageProps }: AppProps) => {
  return (
    <>
      <Head>
        <title>Asyncvideo</title>
        <link rel="icon" href="/mark.svg" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Component {...pageProps} />
    </>
  )
}
export default Web
