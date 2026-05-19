"use client";

interface LoadingAnimationProps {
    onAnimationEnd: () => void;
}

/* Explicit primary blue so SVG is never black when CSS variables aren't applied to SVG */
const PRIMARY_BLUE = 'hsl(225, 100%, 58%)';

const LoadingAnimation = ({ onAnimationEnd }: LoadingAnimationProps) => {
    return (
        <div
            className="fixed inset-0 z-[101] flex items-center justify-center animate-fade-out-loader"
            style={{ backgroundColor: '#E6EDFF' }}
            onAnimationEnd={onAnimationEnd}
            aria-hidden="true"
        >
            <svg
                width="100"
                height="120"
                viewBox="0 0 100 120"
                className="animate-jiggle-lock"
                aria-hidden
            >
                {/* Lock Body — явная заливка, чтобы не было чёрного квадрата */}
                <rect
                    x="10"
                    y="50"
                    width="80"
                    height="60"
                    rx="10"
                    fill={PRIMARY_BLUE}
                />
                {/* Shackle */}
                <path
                    d="M 30 50 V 25 C 30 11.2 38.2 5 50 5 C 61.8 5 70 11.2 70 25 V 50"
                    strokeWidth="12"
                    fill="none"
                    stroke={PRIMARY_BLUE}
                    strokeLinecap="round"
                    className="animate-unlock-shackle"
                    style={{ transformOrigin: '30px 50px' }}
                />
            </svg>
        </div>
    );
};

export default LoadingAnimation;
