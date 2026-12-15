import { BrowserRouter as Router, Routes, Route} from 'react-router-dom';
import './App.css'

import LandingPage from './components/pages/LandingPage.jsx';
import SignUp from './components/pages/SignUp.jsx';
import Login from './components/pages/Login.jsx';
import Chats from './components/pages/Chats.jsx';
import NotFound from './components/pages/NotFound.jsx';
import LoadingPage from './components/pages/LoadingPage.jsx';
import DeviceGate from './components/pages/DeviceGate.jsx';


function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LoadingPage/>} />
        <Route path="/welcome" element={<LandingPage/>} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/login" element={<Login />} />
        <Route path="/chats" element={<DeviceGate><Chats/></DeviceGate>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  )
}

export default App
