import React from 'react';
import { getLanguage } from '../i18n';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('MİYO ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const en = getLanguage() === 'en';
    return (
      <div className="min-h-[100dvh] w-full bg-[#0F172A] text-[#F8F6F1] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[26px] bg-[#131D33] border border-[#F59E0B]/30 p-6 space-y-4 text-center shadow-2xl">
          <h1 className="font-editorial text-xl font-semibold text-[#FCD34D]">
            {en ? 'Something went wrong' : 'Beklenmeyen bir sorun oluştu'}
          </h1>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            {en
              ? 'We hit a temporary hiccup while syncing your conservatory session. Please refresh to continue.'
              : 'Konservatuvar oturumun senkronize edilirken geçici bir hata oluştu. Devam etmek için sayfayı yenileyebilirsin.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-gold px-5 py-2.5 rounded-xl text-sm font-semibold"
          >
            {en ? 'Reload MİYO' : 'MİYO’yu Yenile'}
          </button>
        </div>
      </div>
    );
  }
}
