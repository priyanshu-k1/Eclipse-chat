import React, { useState, useEffect } from 'react';
import './LazyImageLoader.css';

const LazyImageLoader = ({ src, alt, className, onClick, style }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [imageSrc, setImageSrc] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(false);
    
    const img = new Image();
    
    img.onload = () => {
      setImageSrc(src);
      setLoading(false);
    };
    
    img.onerror = () => {
      setError(true);
      setLoading(false);
    };
    
    img.src = src;
    
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src]);

  if (error) {
    return (
      <div className={`image-error ${className || ''}`}>
        <i className="ph ph-image-broken"></i>
        <span>Failed to load image</span>
      </div>
    );
  }

  return (
    <div className={`lazy-image-container ${className || ''}`}>
      {loading && (
        <div className="image-skeleton">
          <div className="skeleton-shimmer"></div>
          <div className="skeleton-icon">
            <i className="ph ph-image"></i>
          </div>
        </div>
      )}
      {imageSrc && (
        <img
          src={imageSrc}
          alt={alt}
          className={`lazy-image ${loading ? 'loading' : 'loaded'}`}
          onClick={onClick}
          style={style}
        />
      )}
    </div>
  );
};

export default LazyImageLoader;