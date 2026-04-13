import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import MainControl from './pages/MainControl';
import RemoteControl from './pages/RemoteControl';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/maincontrol" replace />} />
        <Route path="/maincontrol" element={<MainControl />} />
        <Route path="/remotecontrol" element={<RemoteControl />} />
      </Routes>
    </Router>
  );
}
