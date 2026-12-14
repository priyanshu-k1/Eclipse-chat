
const ProtectedContent = ({ children }) => {
  return (
    <div
      className="protected-content"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {children}
    </div>
  );
}

export default ProtectedContent