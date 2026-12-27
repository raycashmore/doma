import type { ForwardedEmailNotice } from '../board';

export function NoticeFacts({ facts }: { facts: ForwardedEmailNotice['facts'] }) {
  if (facts.length === 0) return null;

  return (
    <dl className="home-source-facts">
      {facts.map((fact) => (
        <div key={`${fact.label}:${fact.value}`}>
          <dt>{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
