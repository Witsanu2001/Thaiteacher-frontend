import { installApiRequestCache } from "../shared/funtion/apiRequestCache";
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import '../shared/index.css'
import App from '../shared/App.tsx'
import '../config/firebase.ts'
import LegalCenter from '../shared/components/LegalCenter.tsx'
import ToastViewport from '../shared/components/ToastViewport.tsx'
import { useModalViewport } from '../shared/funtion/useModalViewport.ts'

function ViewportMetrics() { useModalViewport(); return null }

installApiRequestCache()

declare const __APP_BUILD_ID__: string
document.documentElement.dataset.appBuildId = __APP_BUILD_ID__

const router = createBrowserRouter([{ path: "*", element: <><ViewportMetrics /><App /><LegalCenter /><ToastViewport /></> }])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
