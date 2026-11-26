import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import Button from '../../components/ui/Button.jsx';

function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="rx-canvas min-h-screen flex items-center justify-center p-6 font-display">
      <div className="text-center max-w-md rx-rise">
        <p className="font-serif text-[9rem] leading-none text-foreground">
          4<span className="font-serif-italic text-primary">0</span>4
        </p>
        <h2 className="text-xl font-bold text-foreground mt-2">This page took a sick day.</h2>
        <p className="text-muted mt-2 mb-8">The page you're looking for doesn't exist or has been moved.</p>
        <Button variant="primary" icon="home" onClick={() => navigate(ROUTES.ROOT)}>Back to home</Button>
      </div>
    </div>
  );
}

export default NotFoundPage;
