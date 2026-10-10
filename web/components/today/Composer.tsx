'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

const MAX_LENGTH = 1000;

interface ComposerProps {
  disabled: boolean;
  onSend: (message: string) => void;
}

/** Message box: Enter sends, Shift+Enter adds a new line. */
function Composer({ disabled, onSend }: ComposerProps) {
  const [message, setMessage] = useState('');

  function send() {
    const text = message.trim();
    if (!text || disabled) {
      return;
    }
    onSend(text);
    setMessage('');
  }

  return (
    <div className="border-line border-t px-pad py-4">
      <Textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        maxLength={MAX_LENGTH}
        placeholder="What did you eat? e.g. “a bowl of oatmeal with banana and honey”"
        aria-label="Message"
        rows={3}
        className="resize-none"
      />
      <div className="mt-3 flex items-center gap-3">
        <span className="font-mono text-muted text-xs">
          Enter to send · Shift+Enter for a new line
        </span>
        <div className="flex-1" />
        <Button
          type="button"
          onClick={send}
          disabled={disabled || !message.trim()}
        >
          Send
        </Button>
      </div>
    </div>
  );
}

export default Composer;
