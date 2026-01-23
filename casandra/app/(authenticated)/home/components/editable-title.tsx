"use client";

import { useState, useEffect, useRef } from "react";

interface EditableTitleProps {
  studyId: string;
  initialName: string;
  isEditing: boolean;
  onSave: (studyId: string, newName: string) => void;
  onCancel: () => void;
}

export function EditableTitle({
  studyId,
  initialName,
  isEditing,
  onSave,
  onCancel,
}: EditableTitleProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialName);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    setValue(initialName);
  }, [initialName]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setValue(initialName);
      onCancel();
    }
  };

  const handleSave = () => {
    const trimmedValue = value.trim();
    if (trimmedValue && trimmedValue !== initialName) {
      onSave(studyId, trimmedValue);
    } else {
      setValue(initialName);
      onCancel();
    }
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        onClick={(e) => e.preventDefault()}
        className="text-sm font-medium bg-transparent border-none outline-none text-white w-full cursor-text underline underline-offset-2 decoration-white/50"
      />
    );
  }

  return (
    <p className="text-sm font-medium text-white truncate">{initialName}</p>
  );
}
