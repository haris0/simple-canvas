'use client';

import Konva from "konva";
import { useEffect, useMemo, useRef, useState } from "react";
import { Layer, Rect, Stage, Transformer } from "react-konva";
import { v4 as uuidv4 } from 'uuid';

enum Mode {
  CURSOR = 'cursor',
  RECTANGLE = 'rectangle',
}

interface Shape {
  id: string;
  x: number;
  y: number;
  rotation?: number;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth?: number;
}

interface Position {
  x: number;
  y: number;
}

const CardStyle: React.CSSProperties = {
  background: 'white',
  borderRadius: 12,
  padding: '12px 16px',
  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)'
};

export default function Home() {
  const [mode, setMode] = useState<Mode>(Mode.CURSOR);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentShape, setCurrentShape] = useState<Shape | null>(null);
  
  const rectRefs = useRef(new Map<string, Konva.Node>());
  const transformerRef = useRef<Konva.Transformer>(null);

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = e.target.getStage();
    // In cursor mode, handle selection
    if (mode === Mode.CURSOR) {
      const clickedOnEmpty = e.target === e.target.getStage();
      if (clickedOnEmpty) {
        setSelectedIds([]);
      }
      return;
    }

    // Start drawing
    if (!stage) return;
    
    const pointerPos = stage.getPointerPosition();
    if (!pointerPos) return;
    
    const transformedPos: Position = {
      x: pointerPos.x,
      y: pointerPos.y
    };

    setIsDrawing(true);

    const newShape: Shape = {
      id: uuidv4(),
      x: transformedPos.x,
      y: transformedPos.y,
      width: 0,
      height: 0,
      fill: 'white',
      stroke: 'lightskyblue',
      strokeWidth: 3
    };
    
    setCurrentShape(newShape);
  };

  const handleStageMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isDrawing || !currentShape) return;

    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPos = stage.getPointerPosition();
    if (!pointerPos) return;
    
    const transformedPos: Position = {
      x: pointerPos.x,
      y: pointerPos.y
    };

    const width = transformedPos.x - currentShape.x;
    const height = transformedPos.y - currentShape.y;

    setCurrentShape({
      ...currentShape,
      width,
      height
    });
  };

  const handleStageMouseUp = () => {
    if (isDrawing && currentShape) {
      const shouldAdd = Math.abs(currentShape.width) > 10 || Math.abs(currentShape.height) > 10;
      
      if (shouldAdd) {
        const newShapes = [...shapes, currentShape];
        setShapes(newShapes);
        setMode(Mode.CURSOR);
        setSelectedIds([currentShape.id]);
      }
      
      setIsDrawing(false);
      setCurrentShape(null);
    }
  };

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    const id = e.target.id();
    setShapes(prevShapes => 
      prevShapes.map(shape => 
        shape.id === id ? { ...shape, x: e.target.x(), y: e.target.y() } : shape
      )
    );
    if(currentShape?.id === id) {
      setCurrentShape(prev => prev ? ({ ...prev, x: e.target.x(), y: e.target.y() }) : null);
    }
  };

  const handleRemoveShape = () => {
    if (selectedIds?.length) {
      const newShapes = shapes.filter(s => !selectedIds.includes(s.id));
      setShapes(newShapes);
      setSelectedIds([]);
    }
  };

  const handleShapeClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if(mode !== Mode.CURSOR ) return;
    const clickedId = e.target.id();
    
    const metaPressed = e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey;
    const isSelected = selectedIds.includes(clickedId);

    if (!metaPressed && !isSelected) {
      setSelectedIds([clickedId]);
    } else if (metaPressed && isSelected) {
      setSelectedIds(selectedIds.filter(id => id !== clickedId));
    } else if (metaPressed && !isSelected) {
      setSelectedIds([...selectedIds, clickedId]);
    }
  };

  const handleTransformEnd = (e: Konva.KonvaEventObject<Event>) => {
    const node = e.target;
    const id = node.id();

    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);

    setShapes((prevShapes) =>
      prevShapes.map((shape) => {
        if (shape.id === id) {
          return {
            ...shape,
            x: node.x(),
            y: node.y(),
            width: shape.width * scaleX,
            height: shape.height * scaleY,
            rotation: node.rotation(),
          };
        }
        return shape;
      })
    );
  };

  const selectedMeasurements = useMemo(() => {
    if (selectedIds.length !== 1) return null;

    const shape = shapes.find(s => s.id === selectedIds[0]);
    if (!shape) return null;

    const width = Math.abs(shape.width || 0);
    const height = Math.abs(shape.height || 0);
    return {
      width: width.toFixed(2),
      height: height.toFixed(2),
      area: (width * height).toFixed(2)
    };
  }, [selectedIds, shapes]);

  const toolbarButtonStyle = (isActive: boolean): React.CSSProperties => ({
    padding: '8px 12px',
    border: 'none',
    borderRadius: 8,
    background: isActive ? 'lightskyblue' : '#f3f4f6',
    color: isActive ? 'white' : '#1f2937',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    fontWeight: 500
  });

  // Update transformer when selection changes
  useEffect(() => {
    if (transformerRef.current && selectedIds?.length) {
      const nodes = selectedIds
        .map(id => rectRefs.current.get(id))
        .filter((node): node is Konva.Node => node !== undefined);
      
      transformerRef.current.nodes(nodes);
      transformerRef.current.getLayer()?.batchDraw();
    } else {
      transformerRef.current?.nodes([]);
    }
  }, [selectedIds]);

  // Add keyboard event listener for deleting shapes
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Delete') && selectedIds.length > 0) {
        handleRemoveShape();
      } else if (e.key === 'Escape') {
        setSelectedIds([]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedIds, handleRemoveShape]);

  useEffect(() => {
    setCanvasSize({
      width: window.innerWidth,
      height: window.innerHeight
    })
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#f3f4f6', cursor: mode !== Mode.CURSOR ? 'crosshair' : 'default' }}>
      {/* Toolbar */}
      <div style={{
        position: 'fixed',
        top: 20,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: 8,
        zIndex: 1000,
        cursor: 'default',
        ...CardStyle
      }}>
        <button onClick={() => setMode(Mode.CURSOR)} style={toolbarButtonStyle(mode === Mode.CURSOR)}>
          Cursor
        </button>
        <button onClick={() => setMode(Mode.RECTANGLE)} style={toolbarButtonStyle(mode === Mode.RECTANGLE)}>
          Rectangle
        </button>
      </div>

      {/* Shape Settings Panel */}
      {selectedIds?.length === 1 && (
        <div style={{
          position: 'fixed',
          top: 100,
          left: 20,
          zIndex: 1000,
          minWidth: 200,
          ...CardStyle
        }}>
          <h3 style={{ margin: '0 0 10px 0' }}>
            Shape Settings
          </h3>
          
          {selectedMeasurements && (
            <div style={{ marginBottom: 16, padding: 12, background: '#f9fafb', borderRadius: 8 }}>
              <h4 style={{ margin: '0 0 8px 0', color: 'grey' }}>
                Measurements
              </h4>
              {Object.entries(selectedMeasurements).map(([key, value]) => (
                <div key={key} style={{ display: 'flex', fontSize: 13, justifyContent: 'space-between' }}>
                  <span style={{ color: 'grey', textTransform: 'capitalize' }}>{key}:</span>
                  <span>{value}px</span>
                </div>
              ))}
            </div>
          )}
          
          <button
            onClick={handleRemoveShape}
            style={{
              width: '100%',
              padding: '8px 12px',
              border: 'none',
              borderRadius: 8,
              background: 'lightcoral',
              color: 'white',
              cursor: 'pointer',
            }}
          >
            Remove Shape
          </button>
        </div>
      )}

      {/* Canvas */}
      <Stage
        width={canvasSize.width}
        height={canvasSize.height}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
      >
        <Layer>
          {/* Render saved shapes */}
          {shapes.map((shape) => {
            return (
              <Rect
                key={shape.id}
                id={shape.id}
                x={shape.x}
                y={shape.y}
                width={shape.width}
                height={shape.height}
                fill={shape.fill}
                stroke={shape.stroke}
                strokeWidth={shape.strokeWidth}
                draggable={mode === Mode.CURSOR}
                onClick={handleShapeClick}
                ref={(node) => {node && rectRefs.current.set(shape.id, node)}}
                onDragEnd={handleDragEnd}
                onTransformEnd={handleTransformEnd}
              />
            );
          })}

          {/* Render current drawing shape */}
          {currentShape && (
            <Rect
              x={currentShape.x}
              y={currentShape.y}
              width={currentShape.width}
              height={currentShape.height}
              fill={currentShape.fill}
              stroke={currentShape.stroke}
              strokeWidth={currentShape.strokeWidth}
              opacity={0.7}
            />
          )}

          {/* Transformer for selected shape */}
          {mode === Mode.CURSOR && (
            <Transformer
              ref={transformerRef}
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < 5 || newBox.height < 5) {
                  return oldBox;
                }
                return newBox;
              }}
            />
          )}
        </Layer>
      </Stage>
    </div>
  );
}
