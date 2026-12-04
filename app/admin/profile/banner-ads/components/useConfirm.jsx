'use client';

// Asks a yes/no question with the site's own confirm box (components/ConfirmModal) instead of
// the browser's pop-up. Usage:
//   const [ask, confirmBox] = useConfirm();
//   if (!(await ask({ title, message, confirmText }))) return;
//   ... and render {confirmBox} once in the page.
import { useCallback, useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';

export default function useConfirm() {
  const [question, setQuestion] = useState(null);

  const ask = useCallback(
    (options) => new Promise((resolve) => setQuestion({ ...options, resolve })),
    []
  );
  const answer = (value) => {
    question?.resolve(value);
    setQuestion(null);
  };

  const lines = Array.isArray(question?.message) ? question.message : [question?.message].filter(Boolean);
  const confirmBox = (
    <ConfirmModal
      isOpen={!!question}
      title={question?.title}
      message={lines.map((line) => (
        <span key={line} className="block mt-1">{line}</span>
      ))}
      confirmText={question?.confirmText || 'Yes'}
      cancelText={question?.cancelText || 'Cancel'}
      onConfirm={() => answer(true)}
      onCancel={() => answer(false)}
    />
  );
  return [ask, confirmBox];
}
