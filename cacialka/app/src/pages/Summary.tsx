import { useParams } from 'react-router-dom';
import { SessionView } from './SessionDetail';

export default function Summary() {
  const { id = '' } = useParams();
  return <div className="pt-safe"><SessionView id={id} summary /></div>;
}
