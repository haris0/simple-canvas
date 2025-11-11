'use client';

import Konva from "konva";
import { useEffect, useMemo, useRef, useState, useLayoutEffect, useCallback } from "react";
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
    setIsDrawing(true);

    const newShape: Shape = {
      id: uuidv4(),
      x: pointerPos.x,
      y: pointerPos.y,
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

  const handleStageMouseUp = async () => {
    if (isDrawing && currentShape) {
      const shouldAdd = Math.abs(currentShape.width) > 10 || Math.abs(currentShape.height) > 10;
      
      if (shouldAdd) {
        const newShapes = [...shapes, currentShape];
        setShapes(newShapes);
        setMode(Mode.CURSOR);
        setSelectedIds([currentShape.id]);

        try {
          fetch('/api/shape', {
            method: 'POST',
            body: JSON.stringify(currentShape),
          });
        } catch (error) {
          
        }
      }
      
      setIsDrawing(false);
      setCurrentShape(null);
    }
  };

  const handleDragEnd = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    const id = e.target.id();
    setShapes((prevShapes) => 
      prevShapes.map((shape) => {
        if(shape.id === id) {
          const updatedShape = { ...shape, x: e.target.x(), y: e.target.y() };
          try {
            fetch(`/api/shape/${id}`, {
              method: 'PATCH',
              body: JSON.stringify(updatedShape),
            });
          } catch (error) {
            console.error('Failed to update shape position:', error);
          }
          return updatedShape;
        }
        return shape;
      })
    );
    if(currentShape?.id === id) {
      setCurrentShape(prev => prev ? ({ ...prev, x: e.target.x(), y: e.target.y() }) : null);
    }
  }, [setShapes, currentShape]);

  const handleRemoveShape = useCallback(async () => {
    if (selectedIds?.length) {
      try {
        const newShapes = shapes.filter(s => !selectedIds.includes(s.id));
        setShapes(newShapes);
        setSelectedIds([]);

        await Promise.all(selectedIds.map(id => 
          fetch(`/api/shape/${id}`, { method: 'DELETE' })
        ));
      } catch (error) {
        console.error('Failed to delete shapes:', error);
      }
    }
  }, [selectedIds, shapes]);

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
          const updatedShape = { ...shape,
            x: node.x(),
            y: node.y(),
            width: shape.width * scaleX,
            height: shape.height * scaleY,
            rotation: node.rotation(),
          };
          console.log('Updating shape transform:', updatedShape);
          try {
            fetch(`/api/shape/${id}`, {
              method: 'PATCH',
              body: JSON.stringify(updatedShape),
            });
          } catch (error) {
            console.error('Failed to update shape transform:', error);
          }
          return updatedShape;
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

  const toolbarButtonStyle = (isActive: boolean): string => {
    const baseStyles = 'px-3 py-2 border-none rounded-lg cursor-pointer flex items-center gap-1.5 text-sm font-medium';
    const activeStyles = 'bg-sky-400 text-white';
    const inactiveStyles = 'bg-gray-100 text-gray-800';
    return `${baseStyles} ${isActive ? activeStyles : inactiveStyles}`;
  };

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
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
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

  useLayoutEffect(() => {
    setCanvasSize({
      width: window.innerWidth,
      height: window.innerHeight
    });

    try {
      const fetchShapes = async () => {
        const response = await fetch('/api/shape');
        const result = await response.json();
        console.log('Fetched shapes:', result);
        if (result.shapes) {
          setShapes(result.shapes.map((shape: any) => ({
            id: shape.id,
            ...shape.object
          })));
        }
      };
      fetchShapes();
    } catch (error) {
      console.error('Error fetching shapes:', error);
    }
  }, []);

  return (
    <div className={`w-screen h-screen overflow-hidden bg-gray-100 ${mode !== Mode.CURSOR ? 'cursor-crosshair' : 'cursor-default'}`}>
      {/* Toolbar */}
      <div className="fixed top-5 left-1/2 -translate-x-1/2 flex gap-2 z-50 cursor-default bg-white rounded-xl p-3 shadow-md">
        <button onClick={() => setMode(Mode.CURSOR)} className={toolbarButtonStyle(mode === Mode.CURSOR)}>
          Cursor
        </button>
        <button onClick={() => setMode(Mode.RECTANGLE)} className={toolbarButtonStyle(mode === Mode.RECTANGLE)}>
          Rectangle
        </button>
      </div>

      {/* Shape Settings Panel */}
      {selectedIds?.length === 1 && (
        <div className="fixed top-24 left-5 z-50 min-w-[200px] bg-white rounded-xl p-3 shadow-md">
          <h3 className="m-0 mb-2.5">
            Shape Settings
          </h3>
          
          {selectedMeasurements && (
            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
              <h4 className="m-0 mb-2 text-gray-500">
                Measurements
              </h4>
              {Object.entries(selectedMeasurements).map(([key, value]) => (
                <div key={key} className="flex text-sm justify-between">
                  <span className="text-gray-500 capitalize">{key}:</span>
                  <span>{value}px</span>
                </div>
              ))}
            </div>
          )}
          
          <button
            onClick={handleRemoveShape}
            className="w-full px-3 py-2 border-none rounded-lg bg-red-400 text-white cursor-pointer"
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
                rotation={shape.rotation}
                ref={(node) => {
                  if (node) {
                    rectRefs.current.set(shape.id, node);
                  }
                }}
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
