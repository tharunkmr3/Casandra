"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";

interface MiniChartProps {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
}

export function MiniChart({
  data,
  color = "currentColor",
  height = 24,
  width = 60,
}: MiniChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  const maxValue = Math.max(...data, 1);
  const minValue = Math.min(...data, 0);
  const range = maxValue - minValue || 1;

  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = height - ((value - minValue) / range) * height;
    return `${x},${y}`;
  });

  const linePath = `M ${points.join(" L ")}`;

  // Area path for fill
  const areaPath = `M 0,${height} L ${points.join(" L ")} L ${width},${height} Z`;

  useEffect(() => {
    if (pathRef.current) {
      const pathLength = pathRef.current.getTotalLength();
      
      gsap.fromTo(
        pathRef.current,
        {
          strokeDasharray: pathLength,
          strokeDashoffset: pathLength,
        },
        {
          strokeDashoffset: 0,
          duration: 1,
          ease: "power2.out",
        }
      );
    }
  }, [data]);

  if (data.length < 2) {
    return null;
  }

  return (
    <svg
      ref={svgRef}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
    >
      {/* Gradient definition */}
      <defs>
        <linearGradient id={`gradient-${color}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Area fill */}
      <path
        d={areaPath}
        fill={`url(#gradient-${color})`}
        className="opacity-50"
      />

      {/* Line */}
      <path
        ref={pathRef}
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* End dot */}
      <circle
        cx={width}
        cy={height - ((data[data.length - 1] - minValue) / range) * height}
        r="2"
        fill={color}
      />
    </svg>
  );
}



