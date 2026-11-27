import React from 'react';
import { badgeIcons, icons, logo, svgToDataUri } from '../../lib/motherguard-assets';

interface MgIconProps {
  name: string;
  badge?: boolean;
  className?: string;
}

export const MgIcon: React.FC<MgIconProps> = ({ name, badge = false, className = 'w-6 h-6' }) => {
  const map = badge ? badgeIcons : icons;
  const svg = map[name] || icons['shield'];
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 [&>svg]:w-full [&>svg]:h-full ${className}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};

interface MgLogoProps {
  className?: string;
}

export const MgLogo: React.FC<MgLogoProps> = ({ className = 'h-10 w-auto' }) => {
  return (
    <img
      src={svgToDataUri(logo)}
      alt="MOTHERGUARD — Safety, Health, Care"
      className={`object-contain select-none ${className}`}
      referrerPolicy="no-referrer"
    />
  );
};
