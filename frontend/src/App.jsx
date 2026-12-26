import { BrowserRouter as Router, Routes, Route} from 'react-router-dom';
import './App.css'

import LandingPage from './components/pages/LandingPage.jsx';
import SignUp from './components/pages/SignUp.jsx';
import Login from './components/pages/Login.jsx';
import Chats from './components/pages/Chats.jsx';
import NotFound from './components/pages/NotFound.jsx';
import LoadingPage from './components/pages/LoadingPage.jsx';
import DeviceGate from './components/pages/DeviceGate.jsx';
import PrivacyPolicy from './components/pages/PrivacyPolicy';
import TermsOfService from './components/pages/TermsOfService';
import AddRedirect from './components/pages/AddRedirect.jsx';


function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LoadingPage/>} />
        <Route path="/welcome" element={<LandingPage/>} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/login" element={<Login />} />
        <Route path="/chats" element={<DeviceGate><Chats/></DeviceGate>} />
        <Route path="/add/:eclipseId" element={<AddRedirect />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-of-service" element={<TermsOfService />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  )
}

export default App
