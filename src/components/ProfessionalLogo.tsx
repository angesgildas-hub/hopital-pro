import React from 'react';

interface ProfessionalLogoProps {
  className?: string;
  size?: number;
}

const ProfessionalLogo: React.FC<ProfessionalLogoProps> = ({ className = "", size = 48 }) => {
  return (
    <div className={`flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        {/* Abstract Shield Shape for Protection */}
        <path
          d="M12 2L4 5V11C4 16.19 7.41 21.05 12 22C16.59 21.05 20 16.19 20 11V5L12 2Z"
          fill="currentColor"
          className="text-indigo-600 dark:text-indigo-400"
          fillOpacity="0.15"
        />
        
        {/* Medical Cross with Digital Pulse Integration */}
        <rect x="11" y="7" width="2" height="10" rx="1" fill="currentColor" className="text-indigo-600 dark:text-indigo-400" />
        <rect x="7" y="11" width="10" height="2" rx="1" fill="currentColor" className="text-indigo-600 dark:text-indigo-400" />
        
        {/* Connection/Digital Line */}
        <path
          d="M7 16V17C7 18.1046 7.89543 19 9 19H15C16.1046 19 17 18.1046 17 17V16"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="text-emerald-500 dark:text-emerald-400"
        />
        
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" className="text-indigo-600 dark:text-indigo-400" />
      </svg>
    </div>
  );
};

export default ProfessionalLogo;
