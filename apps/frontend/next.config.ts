import type { NextConfig } from 'next'
import path from 'path'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Gamle URL-er for databehandler (tidligere /processor) skal fortsatt virke for lagrede lenker.
  // Midlertidig redirect (307) i stedet for permanent, slik at en eventuell tilbakerulling ikke hindres av nettleser-cache.
  async redirects() {
    return [
      { source: '/processor', destination: '/databehandler', permanent: false },
      { source: '/processor/:id', destination: '/databehandler/:id', permanent: false },
      // Gamle URL-er for utlevering (tidligere /disclosure)
      { source: '/disclosure', destination: '/utlevering', permanent: false },
      { source: '/disclosure/:path*', destination: '/utlevering/:path*', permanent: false },
      {
        source: '/thirdparty/:thirdPartyCode/disclosure/:path*',
        destination: '/thirdparty/:thirdPartyCode/utlevering/:path*',
        permanent: false,
      },
      {
        source: '/alert/events/disclosure/:id',
        destination: '/alert/events/utlevering/:id',
        permanent: false,
      },
      // Gamle URL-er for behandling (tidligere /process)
      { source: '/process', destination: '/behandling', permanent: false },
      { source: '/process/:path*', destination: '/behandling/:path*', permanent: false },
      {
        source: '/alert/events/process/:id',
        destination: '/alert/events/behandling/:id',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
