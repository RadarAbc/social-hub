import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import SocialHub from './social-hub-v3'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SocialHub />
  </StrictMode>
)