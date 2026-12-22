import type { SkillGroup } from './types';

// Taken from the résumé. Each skill links back to the case studies whose stack lists it.
export const skillGroups: SkillGroup[] = [
  { id: 'languages', name: 'Languages', items: ['Python', 'C++', 'C', 'Java', 'SQL', 'Solidity'] },
  { id: 'ml-data', name: 'ML & data', lenses: ['ai', 'security'], items: ['scikit-learn', 'NumPy', 'pandas', 'PyTorch', 'Autoencoders', 'LSTM', 'Anomaly detection', 'Data preprocessing', 'Schema validation', 'Drift monitoring (PSI)'] },
  { id: 'backend', name: 'Backend & data stores', lenses: ['software', 'security'], items: ['FastAPI', 'Pydantic', 'REST APIs', 'WebSockets', 'React', 'PostgreSQL', 'MySQL', 'MongoDB'] },
  { id: 'practices', name: 'Testing & practices', items: ['pytest', 'Debugging', 'Regression and integration testing', 'Reproducible seeded experiments', 'Config-driven pipelines', 'Technical documentation', 'Git / GitHub code review'] },
  { id: 'ai-tools', name: 'AI & tools', lenses: ['ai'], items: ['LangGraph', 'Local LLMs', 'Speaker verification', 'YOLOv8', 'YuNet', 'SFace', 'MuJoCo', 'Docker', 'Linux', 'AI-assisted development, verified through tests and review'] },
];
