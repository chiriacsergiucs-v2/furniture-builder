import { useEffect, useRef, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string;
  onCommit: (colour: string) => void;
};

/**
 * A colour picker that commits once, on the native `change` event (the picker closing), not on every tick. React's
 * `onChange` fires per tick, which made one model build and undo step each (A24 P6-17).
 */
export function ColourInput({ value, onCommit, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const latest = useRef({ value, onCommit });
  useEffect(() => {
    latest.current = { value, onCommit };
  });
  // Undo or another edit moves the stored colour under the field.
  useEffect(() => {
    if (ref.current) ref.current.value = value;
  }, [value]);
  useEffect(() => {
    const el = ref.current!;
    const commit = () => {
      if (el.value !== latest.current.value.toLowerCase()) latest.current.onCommit(el.value);
    };
    el.addEventListener('change', commit);
    return () => el.removeEventListener('change', commit);
  }, []);
  return <input {...rest} ref={ref} type="color" defaultValue={value} />;
}
