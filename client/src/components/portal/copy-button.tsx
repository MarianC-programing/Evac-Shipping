import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Copia un texto al portapapeles y confirma visualmente (con respaldo para navegadores sin la API). */
export function CopyButton({ text, label, className, variant = 'icon' }: { text: string; label?: string; className?: string; variant?: 'icon' | 'full' }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const Icon = copied ? Check : Copy;
  if (variant === 'full') {
    return (
      <Button type="button" variant="outline" onClick={copy} className={className} aria-live="polite">
        <Icon className={cn('mr-2 h-4 w-4', copied && 'text-emerald-600')} />
        {copied ? '¡Copiado!' : label ?? 'Copiar'}
      </Button>
    );
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? 'Copiado' : `Copiar ${label ?? text}`}
      title={copied ? '¡Copiado!' : 'Copiar'}
      className={cn('rounded-md p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary', className)}
    >
      <Icon className={cn('h-4 w-4', copied && 'text-emerald-600')} />
    </button>
  );
}
