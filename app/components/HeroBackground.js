'use client';

import { useEffect, useState } from 'react';

const IMAGES = ['/images/hero.jpg', '/images/course-1.jpg', '/images/course-2.jpg'];

export default function HeroBackground() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const intervalId = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % IMAGES.length);
    }, 6000);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="hero-backgrounds" aria-hidden="true">
      {IMAGES.map((image, index) => (
        <div
          key={image}
          className={`hero-background ${index === activeIndex ? 'active' : ''}`}
          style={{ backgroundImage: `url("${image}")` }}
        />
      ))}
    </div>
  );
}
