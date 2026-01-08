"use client";

import { useMemo } from "react";

interface GenerativeCardBgProps {
  seed: string;
  className?: string;
  isHovered?: boolean;
}

// Seeded random number generator for consistent results
function seededRandom(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  return function() {
    hash = Math.sin(hash) * 10000;
    return hash - Math.floor(hash);
  };
}

// Color palettes - vibrant and joyful
const palettes = [
  // Electric sunset
  ["#FF3366", "#FF6B35", "#FFE66D", "#FF8C42"],
  // Cyber purple
  ["#7B2FFF", "#C724B1", "#E040FB", "#AA00FF"],
  // Neon ocean
  ["#00E5FF", "#00B8D4", "#1DE9B6", "#00BFA5"],
  // Hot pink party
  ["#FF0080", "#FF4DA6", "#FF1493", "#FF69B4"],
  // Electric lime
  ["#CCFF00", "#76FF03", "#00E676", "#69F0AE"],
  // Sunrise gold
  ["#FFD700", "#FFA000", "#FF6D00", "#FFAB00"],
  // Vivid violet
  ["#8B5CF6", "#A855F7", "#D946EF", "#EC4899"],
  // Aqua blast
  ["#06B6D4", "#22D3EE", "#67E8F9", "#0EA5E9"],
  // Coral reef
  ["#FF6B6B", "#FF8787", "#FFA8A8", "#FF5252"],
  // Tropical punch
  ["#FF006E", "#FB5607", "#FFBE0B", "#8338EC"],
  // Northern lights
  ["#00F5D4", "#00BBF9", "#9B5DE5", "#F15BB5"],
  // Candy pop
  ["#FF595E", "#FFCA3A", "#8AC926", "#1982C4"],
];

// Shape types
type ShapeType = "circle" | "ellipse" | "blob" | "ring" | "square" | "diamond";

interface Shape {
  type: ShapeType;
  x: number;
  y: number;
  size: number;
  color: string;
  blur: number;
  opacity: number;
  rotation: number;
  scale: { x: number; y: number };
}

export function GenerativeCardBg({ seed, className = "", isHovered = false }: GenerativeCardBgProps) {
  const { shapes, baseGradient, overlayGradient } = useMemo(() => {
    const random = seededRandom(seed);
    
    // Pick a palette
    const paletteIndex = Math.floor(random() * palettes.length);
    const palette = palettes[paletteIndex];
    
    // Generate base gradient - more vibrant
    const gradientAngle = Math.floor(random() * 360);
    const color1 = palette[Math.floor(random() * palette.length)];
    const color2 = palette[Math.floor(random() * palette.length)];
    const baseGradient = `linear-gradient(${gradientAngle}deg, ${color1}30, ${color2}40)`;
    
    // Overlay gradient for depth
    const overlayAngle = Math.floor(random() * 360);
    const overlayGradient = `linear-gradient(${overlayAngle}deg, transparent 0%, ${palette[0]}15 50%, transparent 100%)`;
    
    // Generate shapes
    const shapeCount = 3 + Math.floor(random() * 4); // 3-6 shapes
    const shapes: Shape[] = [];
    
    const shapeTypes: ShapeType[] = ["circle", "ellipse", "blob", "ring", "square", "diamond"];
    
    for (let i = 0; i < shapeCount; i++) {
      const type = shapeTypes[Math.floor(random() * shapeTypes.length)];
      shapes.push({
        type,
        x: random() * 120 - 10, // -10% to 110% for overflow effect
        y: random() * 120 - 10,
        size: 40 + random() * 100, // 40-140px
        color: palette[Math.floor(random() * palette.length)],
        blur: 25 + random() * 50, // 25-75px blur
        opacity: 0.3 + random() * 0.4, // 0.3-0.7 opacity
        rotation: random() * 360,
        scale: {
          x: 0.5 + random() * 1,
          y: 0.5 + random() * 1,
        },
      });
    }
    
    return { shapes, baseGradient, overlayGradient };
  }, [seed]);

  const renderShape = (shape: Shape, index: number) => {
    // Each shape gets unique hover movement based on index
    const hoverOffsetX = (index % 2 === 0 ? 1 : -1) * (5 + (index * 3) % 10);
    const hoverOffsetY = (index % 3 === 0 ? 1 : -1) * (3 + (index * 2) % 8);
    const hoverScale = 1 + (index % 4) * 0.05;
    
    const baseStyle: React.CSSProperties = {
      position: "absolute",
      left: `${shape.x}%`,
      top: `${shape.y}%`,
      width: shape.size,
      height: shape.size,
      backgroundColor: shape.color,
      opacity: isHovered ? Math.min(shape.opacity + 0.15, 0.9) : shape.opacity,
      filter: `blur(${isHovered ? shape.blur * 0.85 : shape.blur}px)`,
      transform: isHovered 
        ? `translate(${hoverOffsetX}px, ${hoverOffsetY}px) rotate(${shape.rotation + 5}deg) scale(${shape.scale.x * hoverScale}, ${shape.scale.y * hoverScale})`
        : `rotate(${shape.rotation}deg) scale(${shape.scale.x}, ${shape.scale.y})`,
      transition: "all 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
      pointerEvents: "none",
    };

    switch (shape.type) {
      case "circle":
        return (
          <div
            key={index}
            style={{
              ...baseStyle,
              borderRadius: "50%",
            }}
          />
        );
      case "ellipse":
        return (
          <div
            key={index}
            style={{
              ...baseStyle,
              borderRadius: "50%",
              width: shape.size * 1.5,
            }}
          />
        );
      case "blob":
        return (
          <div
            key={index}
            style={{
              ...baseStyle,
              borderRadius: isHovered 
                ? "40% 60% 60% 40% / 40% 40% 60% 60%" 
                : "30% 70% 70% 30% / 30% 30% 70% 70%",
            }}
          />
        );
      case "ring":
        return (
          <div
            key={index}
            style={{
              ...baseStyle,
              backgroundColor: "transparent",
              border: `${shape.size * 0.15}px solid ${shape.color}`,
              borderRadius: "50%",
            }}
          />
        );
      case "square":
        return (
          <div
            key={index}
            style={{
              ...baseStyle,
              borderRadius: "15%",
            }}
          />
        );
      case "diamond":
        return (
          <div
            key={index}
            style={{
              ...baseStyle,
              borderRadius: "10%",
              transform: isHovered
                ? `translate(${hoverOffsetX}px, ${hoverOffsetY}px) rotate(${shape.rotation + 50}deg) scale(${shape.scale.x * hoverScale}, ${shape.scale.y * hoverScale})`
                : `rotate(${shape.rotation + 45}deg) scale(${shape.scale.x}, ${shape.scale.y})`,
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div 
      className={`absolute inset-0 overflow-hidden ${className}`}
      style={{ background: baseGradient }}
    >
      {/* Base layer with subtle noise texture */}
      <div 
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
          backgroundSize: "100px 100px",
        }}
      />
      
      {/* Floating shapes */}
      {shapes.map((shape, index) => renderShape(shape, index))}
      
      {/* Overlay gradient for extra depth */}
      <div 
        className="absolute inset-0"
        style={{ background: overlayGradient }}
      />
      
      {/* Subtle vignette effect */}
      <div 
        className="absolute inset-0"
        style={{
          background: "radial-gradient(ellipse at center, transparent 0%, rgba(0,0,0,0.08) 100%)",
        }}
      />
    </div>
  );
}

