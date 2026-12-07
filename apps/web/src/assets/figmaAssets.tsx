import sneakerShowcaseImg from './figma/c5ca9.png';
import sneakerModelImg from './figma/2b4e2.png';
import loungeChairImg from './figma/46fd7.png';
import foxFigurineImg from './figma/783e2.png';
import ceramicMugImg from './figma/89309.png';
import limeCubeMarkSvg from './figma/ab70f.svg';
import limeCubeWorkspaceSvg from './figma/fc004.svg';
import xyzGizmoSvg from './figma/b7989.svg';
import boundingBoxOverlaySvg from './figma/5d6b4.svg';
import uploadCloudSvg from './figma/f3a05.svg';
import exportBoxSvg from './figma/88ca5.svg';
import exportStlSvg from './figma/38fdb.svg';

export const figmaImages = {
  sneakerShowcase: sneakerShowcaseImg,
  sneakerModel: sneakerModelImg,
  loungeChair: loungeChairImg,
  foxFigurine: foxFigurineImg,
  ceramicMug: ceramicMugImg,
};

export const figmaSvgs = {
  limeCubeLanding: limeCubeMarkSvg,
  limeCubeWorkspace: limeCubeWorkspaceSvg,
  xyzGizmo: xyzGizmoSvg,
  boundingBoxOverlay: boundingBoxOverlaySvg,
  uploadCloud: uploadCloudSvg,
  exportBox: exportBoxSvg,
  exportStl: exportStlSvg,
};

type IconProps = {
  className?: string;
  size?: number;
};

export function BrandLogoMark({
  variant = 'workspace',
  className = '',
}: {
  variant?: 'landing' | 'workspace';
  className?: string;
}) {
  const width = variant === 'landing' ? 28 : 29;
  const height = variant === 'landing' ? 30 : 31;
  return (
    <img
      src={variant === 'landing' ? limeCubeMarkSvg : limeCubeWorkspaceSvg}
      alt=""
      width={width}
      height={height}
      className={className}
      style={{ width, height, display: 'block', flexShrink: 0 }}
    />
  );
}

export function FolderNavIcon({ className = '', size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.25 4.5H6.75L8.25 6H15V14.25H2.25V4.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function UploadNavIcon({ className = '', size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 12V3M12 6L9 3L6 6M3 11.25V15H15V11.25"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SparkNavIcon({ className = '', size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 1.5L10.875 7.125L16.5 9L10.875 10.875L9 16.5L7.125 10.875L1.5 9L7.125 7.125L9 1.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CubeNavIcon({ className = '', size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 5.625V12.375L9 15.75L15 12.375V5.625L9 2.25L3 5.625ZM15 5.625L9 9M9 15.75V9M3 5.625L9 9"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function InspectNavIcon({ className = '', size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.75 3H3V6.75M11.25 3H15V6.75M15 11.25V15H11.25M6.75 15H3V11.25M6 11.25L8.25 9L9.75 10.5L12 6.75"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DownNavIcon({ className = '', size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 2.25V11.25M12 8.25L9 11.25L6 8.25M3 12V15H15V12"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GearNavIcon({ className = '', size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.75 3H11.25L12 5.25L14.25 6V11.25L12 12L11.25 14.25H6.75L6 12L3.75 11.25V6L6 5.25L6.75 3ZM11.25 9C11.25 8.40326 11.0129 7.83097 10.591 7.40901C10.169 6.98705 9.59674 6.75 9 6.75C8.40326 6.75 7.83097 6.98705 7.40901 7.40901C6.98705 7.83097 6.75 8.40326 6.75 9C6.75 9.59674 6.98705 10.169 7.40901 10.591C7.83097 11.0129 8.40326 11.25 9 11.25C9.59674 11.25 10.169 11.0129 10.591 10.591C11.0129 10.169 11.25 9.59674 11.25 9Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HelpNavIcon({ className = '', size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.75 6.75C6.77351 6.34387 6.90668 5.95172 7.13535 5.61526C7.36402 5.27881 7.67963 5.01064 8.0486 4.83931C8.41756 4.66797 8.82608 4.59987 9.23067 4.64226C9.63526 4.68464 10.0208 4.83593 10.3462 5.08001C10.6717 5.3241 10.9249 5.65185 11.0788 6.02839C11.2328 6.40493 11.2818 6.81617 11.2207 7.21835C11.1595 7.62053 10.9904 7.99861 10.7314 8.31234C10.4725 8.62607 10.1333 8.86372 9.75 9C9 9 9 9.75 9 10.5M9 12.75V12.9M16.5 9C16.5 7.01088 15.7098 5.10322 14.3033 3.6967C12.8968 2.29018 10.9891 1.5 9 1.5C7.01088 1.5 5.10322 2.29018 3.6967 3.6967C2.29018 5.10322 1.5 7.01088 1.5 9C1.5 10.9891 2.29018 12.8968 3.6967 14.3033C5.10322 15.7098 7.01088 16.5 9 16.5C10.9891 16.5 12.8968 15.7098 14.3033 14.3033C15.7098 12.8968 16.5 10.9891 16.5 9Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SunThemeIcon({ className = '', size = 17 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 17 17" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.5 1.41667V2.83333M8.5 14.1667V15.5833M1.41667 8.5H2.83333M14.1667 8.5H15.5833M3.54167 3.54167L4.95833 4.95833M12.0417 12.0417L13.4583 13.4583M13.4583 3.54167L12.0417 4.95833M4.95833 12.0417L3.54167 13.4583M11.3333 8.5C11.3333 7.74855 11.0348 7.02788 10.5035 6.49653C9.97212 5.96518 9.25145 5.66667 8.5 5.66667C7.74855 5.66667 7.02788 5.96518 6.49653 6.49653C5.96518 7.02788 5.66667 7.74855 5.66667 8.5C5.66667 9.25145 5.96518 9.97212 6.49653 10.5035C7.02788 11.0348 7.74855 11.3333 8.5 11.3333C9.25145 11.3333 9.97212 11.0348 10.5035 10.5035C11.0348 9.97212 11.3333 9.25145 11.3333 8.5Z"
        stroke="currentColor"
        strokeWidth="1.13333"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
