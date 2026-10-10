'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { saveTargets } from '@/lib/actions/day';
import { MACROS, type Macros } from '@/lib/day';

interface TargetsDialogProps {
  targets: Macros;
  onSaved: () => void;
}

/** Edit the signed-in user's daily calorie and macro targets. */
function TargetsDialog({ targets, onSaved }: TargetsDialogProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(targets);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveTargets(values);
      setOpen(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setValues(targets);
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          Edit targets
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={save}>
          <DialogHeader>
            <DialogTitle>Daily targets</DialogTitle>
            <DialogDescription>
              Your goals for each day. You can also ask in the chat, e.g. “set
              my targets for 55 kg”.
            </DialogDescription>
          </DialogHeader>
          <div className="my-5 grid grid-cols-2 gap-4">
            {MACROS.map(({ key, label, unit }) => (
              <div key={key} className="grid gap-1.5">
                <Label htmlFor={`target-${key}`}>
                  {label} ({unit})
                </Label>
                <Input
                  id={`target-${key}`}
                  type="number"
                  inputMode="numeric"
                  min={key === 'calories' ? 500 : 0}
                  max={key === 'calories' ? 10000 : 1000}
                  required
                  value={values[key]}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [key]: Number(e.target.value) }))
                  }
                />
              </div>
            ))}
          </div>
          {error && (
            <p
              role="alert"
              className="mb-4 border border-line p-3 font-mono text-xs"
            >
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default TargetsDialog;
