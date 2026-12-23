"use client";

import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type { DailySeriesPoint, DistributionSlice, HourlyBucket } from "@/lib/analytics/engine";
import { CATEGORY_COLORS } from "@/lib/constants";

const tooltipStyle = {
  backgroundColor: "rgba(22, 10, 18, 0.96)",
  border: "1px solid rgba(255, 220, 235, 0.14)",
  borderRadius: "12px",
  color: "#f8f2f5",
  fontSize: "12px",
  boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
};

export function FocusTrendChart({ data }: { data: DailySeriesPoint[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="focusFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.42} />
              <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="distFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#ec4899" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#ec4899" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,220,235,0.07)" vertical={false} />
          <XAxis dataKey="day" stroke="#9e8894" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#9e8894" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11, color: "#cbb9c3" }} />
          <Area
            type="monotone"
            dataKey="focusMinutes"
            name="Focus (min)"
            stroke="#22d3ee"
            strokeWidth={2.4}
            fill="url(#focusFill)"
          />
          <Area
            type="monotone"
            dataKey="distractionMinutes"
            name="Distracted (min)"
            stroke="#ec4899"
            strokeWidth={2}
            fill="url(#distFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeeklyProgressBarChart({ data }: { data: DailySeriesPoint[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,220,235,0.07)" vertical={false} />
          <XAxis dataKey="day" stroke="#9e8894" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#9e8894" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="focusMinutes" name="Focus Minutes" fill="#22d3ee" radius={[6, 6, 0, 0]} maxBarSize={32} />
          <Bar dataKey="distractionMinutes" name="Distraction Minutes" fill="#ec4899" radius={[6, 6, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryPieChart({ data }: { data: DistributionSlice[] }) {
  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={88}
            paddingAngle={3}
            stroke="rgba(15,10,14,0.8)"
            strokeWidth={2}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] ?? "#94a3b8"} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number | string) => [`${value} min`, "Duration"]}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HourlyActivityChart({ data }: { data: HourlyBucket[] }) {
  const filtered = data.filter((h) => h.hour >= 6 && h.hour <= 23);
  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={filtered} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,220,235,0.07)" vertical={false} />
          <XAxis dataKey="hour" stroke="#9e8894" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(h) => `${h}h`} />
          <YAxis stroke="#9e8894" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(h) => `${String(h).padStart(2, "0")}:00 – ${String(Number(h) + 1).padStart(2, "0")}:00`} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="focusMinutes" name="Focus (min)" fill="#22d3ee" radius={[4, 4, 0, 0]} />
          <Bar dataKey="distractionMinutes" name="Distracted (min)" fill="#ec4899" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DNARadarChart({
  data,
}: {
  data: Array<{ axis: string; score: number; fullMark: 100 }>;
}) {
  return (
    <div className="h-[290px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="72%">
          <PolarGrid stroke="rgba(255,220,235,0.14)" />
          <PolarAngleAxis dataKey="axis" tick={{ fill: "#cbb9c3", fontSize: 11 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
          <Radar
            name="Focus Profile"
            dataKey="score"
            stroke="#22d3ee"
            strokeWidth={2.2}
            fill="#ec4899"
            fillOpacity={0.28}
          />
          <Tooltip contentStyle={tooltipStyle} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ScreenTimeStackedChart({ data }: { data: DailySeriesPoint[] }) {
  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,220,235,0.07)" vertical={false} />
          <XAxis dataKey="day" stroke="#9e8894" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#9e8894" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="productiveScreenMinutes" name="Productive/Academic (min)" stackId="a" fill="#22d3ee" radius={[0, 0, 0, 0]} />
          <Bar
            dataKey={(row: DailySeriesPoint) => Math.max(0, row.screenMinutes - row.productiveScreenMinutes)}
            name="Other/Leisure (min)"
            stackId="a"
            fill="#ec4899"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
