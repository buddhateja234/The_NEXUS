'use client';

import { useEffect } from 'react';
import { useRouter, usePathname  } from 'next/navigation';

export default function HomePage() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Check if user is already logged in
    const token = localStorage.getItem('token');
    if (pathname.endsWith('/games/tactical-battle')) {
      router.push('/games/tactical-battle');
      console.log("On an admin route");
    }
    if (pathname.endsWith('/games/pokemon')) {
      router.push('/games/pokemon');
      console.log("On an admin route");
    }

    if (pathname.endsWith('/games/word-chain')) {
      router.push('/games/word-chain');
      console.log("On an admin route");
    }
    
    if (token) {
      // If logged in, redirect to dashboard
      router.push('/dashboard');
    }
    else {
      // If not logged in, redirect to login page
      router.push('/login');
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="text-white text-xl">Loading...</div>
    </div>
  );
}
