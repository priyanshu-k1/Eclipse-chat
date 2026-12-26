import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";

const AddRedirect = () => {
  const { eclipseId } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    const cleanId = eclipseId?.trim();
    if (cleanId) {
      sessionStorage.setItem("pendingAddEclipseId", cleanId);
    }
    const token = localStorage.getItem("token");
    navigate(token ? "/chats" : "/login", { replace: true });
  }, [eclipseId, navigate]);

  return null;
};

export default AddRedirect;