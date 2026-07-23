import React from 'react';

interface StatusBadgeProps {
  status: 'QUEUED' | 'VERIFIED' | 'FLAGGED' | 'REJECTED' | 'EXPORTED' | string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const normalized = status.toUpperCase();

  let bgColor = 'bg-gray-100 text-gray-800 border-gray-300';
  let label = normalized;

  switch (normalized) {
    case 'VERIFIED':
      bgColor = 'bg-[#E8F5E9] text-[#2E7D32] border-[#2E7D32]';
      label = 'Verified';
      break;
    case 'FLAGGED':
      bgColor = 'bg-[#FFF8E1] text-[#C77C00] border-[#C77C00]';
      label = 'Flagged';
      break;
    case 'REJECTED':
      bgColor = 'bg-[#FFEBEE] text-[#B3261E] border-[#B3261E]';
      label = 'Rejected';
      break;
    case 'QUEUED':
      bgColor = 'bg-[#E3F2FD] text-[#1565C0] border-[#1565C0]';
      label = 'Queued';
      break;
    case 'EXPORTED':
      bgColor = 'bg-[#F3E5F5] text-[#7B1FA2] border-[#7B1FA2]';
      label = 'Exported';
      break;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${bgColor}`}
    >
      <span className="w-2 h-2 rounded-full bg-current" />
      {label}
    </span>
  );
};
