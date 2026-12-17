// app/(marketing)/page.tsx

import HeroSection from '@/app/(marketing)/_components/hero-section'

// HeroSection resolves the current user itself (getCachedUser is request-cached),
// so the page adds no data fetching of its own.
export default function Home() {
  return <HeroSection />
}
